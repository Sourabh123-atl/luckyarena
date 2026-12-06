import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import {
  SECURITY_SESSION_COOKIE,
  revokeUserSession,
  verifySessionKeyCookie,
} from "@/lib/security/session-security";
import { appendSecurityAuditLog, readStore, writeStore } from "@/lib/store";
import { cookies } from "next/headers";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session?.userId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const cookieStore = await cookies();
  const currentSessionKey = verifySessionKeyCookie(
    cookieStore.get(SECURITY_SESSION_COOKIE)?.value
  );

  const store = await readStore();
  const sessions = (store.securitySessions || [])
    .filter((s) => s.userId === session.userId)
    .map((s) => ({
      id: s.id,
      userAgentFamily: s.userAgentFamily,
      switchedAccountsCount: s.switchedAccountsCount,
      isRevoked: s.isRevoked,
      revokedAt: s.revokedAt,
      lastActiveAt: s.lastActiveAt,
      createdAt: s.createdAt,
      isCurrent: Boolean(currentSessionKey && s.sessionKey === currentSessionKey),
    }));

  const recentEvents = (store.fraudDetectionEvents || [])
    .filter((e) => e.userId === session.userId)
    .slice(0, 15);

  const reviewCases = (store.fraudReviewCases || []).filter(
    (c) => c.userId === session.userId
  );

  return NextResponse.json({
    sessions,
    recentEvents,
    reviewCases,
  });
}

export async function PATCH(request: Request) {
  try {
    const session = await getSessionFromCookies();
    if (!session?.userId) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const store = await readStore();
    const user = store.users.find((u) => u.id === session.userId);
    const cookieStore = await cookies();
    const currentSessionKey = verifySessionKeyCookie(
      cookieStore.get(SECURITY_SESSION_COOKIE)?.value
    );

    const revokedCount = revokeUserSession(store, {
      userId: session.userId,
      sessionId: body?.sessionId ? String(body.sessionId) : undefined,
      revokeAllExceptKey:
        body?.revokeOtherSessions && currentSessionKey
          ? currentSessionKey
          : undefined,
    });

    appendSecurityAuditLog(store, {
      actorUserId: session.userId,
      actorUsername: user?.username || session.userId,
      actorRole: session.role,
      action: "USER_SESSION_REVOKED",
      targetType: "security_session",
      targetId: String(body?.sessionId || "other_sessions"),
      metadata: { revokedCount },
    });
    await writeStore(store);

    return NextResponse.json({ ok: true, revokedCount });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to revoke session." },
      { status: 500 }
    );
  }
}
