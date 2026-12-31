import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { parseMetaSignedRequest } from "@/lib/instagram-oauth";
import {
  IG_HOST_COOKIE,
  IG_TOKEN_COOKIE,
} from "@/app/api/auth/instagram/callback/route";

function resolveAppUrl(request: NextRequest): string {
  const vercelHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    (vercelHost
      ? `https://${vercelHost}`
      : `${request.nextUrl.protocol}//${request.nextUrl.host}`)
  ).replace(/\/$/, "");
}

/**
 * Meta App Review Data Deletion Callback
 * Validates Meta's `signed_request` via HMAC-SHA256 and returns a confirmation code + status URL.
 */
export async function POST(request: NextRequest) {
  const appSecret =
    process.env.META_APP_SECRET || process.env.INSTAGRAM_APP_SECRET || "";
  if (!appSecret) {
    return NextResponse.json(
      { error: "META_APP_SECRET is not configured on this server." },
      { status: 500 }
    );
  }

  let signedRequest = "";
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = await request.json().catch(() => null);
    signedRequest = String(body?.signed_request || "");
  } else {
    const rawBody = await request.text();
    const form = new URLSearchParams(rawBody);
    signedRequest = String(form.get("signed_request") || "");
  }

  const parsed = parseMetaSignedRequest(signedRequest, appSecret);
  if (!parsed.valid) {
    return NextResponse.json(
      { error: parsed.error || "Invalid Meta signed_request." },
      { status: 400 }
    );
  }

  const confirmationCode = `del_${randomBytes(8).toString("hex")}`;
  const statusUrl = `${resolveAppUrl(
    request
  )}/privacy#data-deletion`;

  const response = NextResponse.json(
    {
      url: statusUrl,
      confirmation_code: confirmationCode,
    },
    { status: 200 }
  );
  response.cookies.set(IG_TOKEN_COOKIE, "", {
    httpOnly: true,
    path: "/",
    maxAge: 0,
  });
  response.cookies.set(IG_HOST_COOKIE, "", {
    httpOnly: true,
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const appUrl = resolveAppUrl(request);
  return NextResponse.json({
    ok: true,
    instructionsUrl: `${appUrl}/privacy#data-deletion`,
    message:
      "LuckyArena stores Instagram OAuth tokens only in encrypted HttpOnly session cookies (never in persistent public storage). Click Disconnect on /giveaways/instagram or revoke LuckyArena inside Facebook Business Integrations to remove access immediately.",
  });
}
