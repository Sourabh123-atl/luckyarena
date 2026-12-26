import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { getIntegrationStatus } from "@/lib/env";

export const DISCORD_STATE_COOKIE = "luckyarena_discord_state";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const returnTo = searchParams.get("next") || "/giveaways/discord";
  const status = getIntegrationStatus();

  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  const redirectUri =
    process.env.DISCORD_REDIRECT_URI ||
    `${status.appUrl}/api/auth/discord/callback`;

  if (!clientId || !clientSecret) {
    return NextResponse.json({
      configured: false,
      message:
        "Discord OAuth2 credentials (DISCORD_CLIENT_ID + DISCORD_CLIENT_SECRET) are not configured on this server.",
    });
  }

  const statePayload = Buffer.from(
    JSON.stringify({ nonce: randomUUID().slice(0, 8), returnTo })
  ).toString("base64url");

  const authorizeUrl = new URL("https://discord.com/oauth2/authorize");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("scope", "identify guilds");
  authorizeUrl.searchParams.set("state", statePayload);

  if (searchParams.get("mode") === "json") {
    return NextResponse.json({ configured: true, authorizeUrl: authorizeUrl.toString() });
  }

  const response = NextResponse.redirect(authorizeUrl.toString());
  response.cookies.set(DISCORD_STATE_COOKIE, statePayload, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return response;
}
