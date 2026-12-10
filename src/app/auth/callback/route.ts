import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import {
  SECURITY_SESSION_COOKIE,
  getOrCreateSessionKeyFromCookies,
  parseUserAgentFamily,
  recordSessionActivity,
  signSessionKeyCookie,
} from "@/lib/security/session-security";
import {
  analyzeAndRecordNetworkRisk,
  extractRequestNetworkContext,
} from "@/lib/security/network-risk";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { syncSupabaseUserToStore } from "@/lib/supabase/sync-user";
import { appendSecurityAuditLog, readStore, writeStore } from "@/lib/store";

function resolveSafeNextPath(rawNext: string | null): string {
  if (!rawNext) return "/dashboard";
  if (!rawNext.startsWith("/") || rawNext.startsWith("//")) return "/dashboard";
  return rawNext;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = resolveSafeNextPath(searchParams.get("next"));
  const oauthError =
    searchParams.get("error_description") || searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      `${origin}/login?auth_error=${encodeURIComponent(oauthError)}`
    );
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(
      `${origin}/login?auth_error=${encodeURIComponent(
        "Supabase Auth is not configured on this server."
      )}`
    );
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(
        `${origin}/login?auth_error=${encodeURIComponent(error.message)}`
      );
    }
  }

  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return NextResponse.redirect(
      `${origin}/login?auth_error=${encodeURIComponent(
        "Could not complete sign-in session. Please try again."
      )}`
    );
  }

  const store = await readStore();
  const { user } = syncSupabaseUserToStore(store, data.user);

  const netCtx = extractRequestNetworkContext(request);
  const { sessionKey } = await getOrCreateSessionKeyFromCookies();
  const sessResult = recordSessionActivity(store, {
    sessionKey,
    userId: user.id,
    userAgentFamily: parseUserAgentFamily(request.headers.get("user-agent")),
    ipHash: netCtx.ipHash,
    networkBucket: netCtx.networkBucket,
  });

  const netResult = analyzeAndRecordNetworkRisk(store, {
    userId: user.id,
    sessionId: sessResult.session.id,
    networkContext: netCtx,
    eventType: "login",
  });

  const events = [...sessResult.events, ...netResult.events];
  if (events.length > 0) {
    if (!store.fraudDetectionEvents) store.fraudDetectionEvents = [];
    store.fraudDetectionEvents.unshift(...events);
  }

  appendSecurityAuditLog(store, {
    actorUserId: user.id,
    actorUsername: user.username,
    actorRole: user.role,
    action: "OAUTH_LOGIN",
    targetType: "user",
    targetId: user.id,
    metadata: {
      provider:
        (data.user.app_metadata?.provider as string) || "supabase_oauth",
    },
  });

  await writeStore(store);

  const sessionToken = signSessionToken({
    userId: user.id,
    role: user.role,
    exp: Date.now() + 7 * 24 * 3600 * 1000,
  });

  const response = NextResponse.redirect(`${origin}${nextPath}`);
  response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 3600,
  });
  response.cookies.set(SECURITY_SESSION_COOKIE, signSessionKeyCookie(sessionKey), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 24 * 3600,
  });

  return response;
}
