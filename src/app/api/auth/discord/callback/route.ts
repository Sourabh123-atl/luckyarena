import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { getSessionFromCookies } from "@/lib/auth";
import { getIntegrationStatus } from "@/lib/env";
import { appendAuditLog, readStore, writeStore } from "@/lib/store";
import { DISCORD_STATE_COOKIE } from "../route";

export const DISCORD_USER_COOKIE = "luckyarena_discord_user";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state") || "";
  const errDesc =
    searchParams.get("error_description") || searchParams.get("error");
  const status = getIntegrationStatus();

  let returnTo = "/giveaways/discord";
  if (state) {
    try {
      const decoded = JSON.parse(
        Buffer.from(state, "base64url").toString("utf8")
      );
      if (typeof decoded?.returnTo === "string" && decoded.returnTo.startsWith("/")) {
        returnTo = decoded.returnTo;
      }
    } catch {
      // keep default path
    }
  }

  if (errDesc || !code) {
    return NextResponse.redirect(
      `${status.appUrl}${returnTo}?discord_error=${encodeURIComponent(
        errDesc || "Discord authorization was cancelled."
      )}`
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(DISCORD_STATE_COOKIE)?.value;
  if (expectedState && expectedState !== state) {
    return NextResponse.redirect(
      `${status.appUrl}${returnTo}?discord_error=${encodeURIComponent(
        "Discord OAuth state mismatch. Please retry connecting."
      )}`
    );
  }

  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  const redirectUri =
    process.env.DISCORD_REDIRECT_URI ||
    `${status.appUrl}/api/auth/discord/callback`;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${status.appUrl}${returnTo}?discord_error=${encodeURIComponent(
        "DISCORD_CLIENT_ID or DISCORD_CLIENT_SECRET is not set on server."
      )}`
    );
  }

  try {
    const form = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    });

    const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      cache: "no-store",
    });
    const tokenData = await tokenRes.json();

    if (!tokenRes.ok || !tokenData?.access_token) {
      return NextResponse.redirect(
        `${status.appUrl}${returnTo}?discord_error=${encodeURIComponent(
          tokenData?.error_description ||
            tokenData?.message ||
            "Failed to exchange Discord OAuth2 code."
        )}`
      );
    }

    const authHeaders = {
      Authorization: `Bearer ${tokenData.access_token}`,
    };

    const [userRes, guildsRes] = await Promise.all([
      fetch("https://discord.com/api/v10/users/@me", {
        headers: authHeaders,
        cache: "no-store",
      }),
      fetch("https://discord.com/api/v10/users/@me/guilds", {
        headers: authHeaders,
        cache: "no-store",
      }),
    ]);

    const userData = await userRes.json();
    const guildsData = guildsRes.ok ? await guildsRes.json() : [];

    if (!userRes.ok || !userData?.id) {
      return NextResponse.redirect(
        `${status.appUrl}${returnTo}?discord_error=${encodeURIComponent(
          "Could not load Discord user profile."
        )}`
      );
    }

    const avatarUrl = userData.avatar
      ? `https://cdn.discordapp.com/avatars/${userData.id}/${userData.avatar}.png?size=128`
      : undefined;

    const discordProfilePayload = {
      id: String(userData.id),
      username: String(userData.username),
      globalName: userData.global_name ? String(userData.global_name) : String(userData.username),
      avatarUrl,
      guildIds: Array.isArray(guildsData)
        ? guildsData.map((g: { id: string; name?: string }) => ({
            id: String(g.id),
            name: String(g.name || "Server"),
          }))
        : [],
      connectedAt: new Date().toISOString(),
    };

    // Persist linked Discord account on active LuckyArena user if signed in
    const session = await getSessionFromCookies();
    if (session?.userId) {
      const store = await readStore();
      const existingIdx = store.connectedAccounts.findIndex(
        (a) =>
          a.userId === session.userId &&
          a.platform === "discord" &&
          a.platformAccountId === discordProfilePayload.id
      );
      const nowIso = new Date().toISOString();
      if (existingIdx >= 0) {
        store.connectedAccounts[existingIdx] = {
          ...store.connectedAccounts[existingIdx],
          handle: `@${discordProfilePayload.username}`,
          verificationStatus: "verified_oauth",
          verificationSource: "discord_oauth2",
          verifiedAt: nowIso,
          status: "connected",
        };
      } else {
        store.connectedAccounts.push({
          id: `conn-dc-${randomUUID().slice(0, 8)}`,
          userId: session.userId,
          platform: "discord",
          platformAccountId: discordProfilePayload.id,
          handle: `@${discordProfilePayload.username}`,
          accountType: "Discord OAuth2",
          verificationStatus: "verified_oauth",
          verificationSource: "discord_oauth2",
          verifiedAt: nowIso,
          connectedAt: nowIso,
          status: "connected",
        });
      }
      const actorUser = store.users.find((u) => u.id === session.userId);
      await appendAuditLog(store, {
        actor: actorUser?.username || session.userId,
        action: "DISCORD_OAUTH_CONNECTED",
        entityType: "connected_account",
        entityId: discordProfilePayload.id,
        summary: `Connected Discord account @${discordProfilePayload.username} via official OAuth2.`,
      });
      await writeStore(store);
    }

    const res = NextResponse.redirect(
      `${status.appUrl}${returnTo}?discord=connected`
    );
    res.cookies.set(DISCORD_STATE_COOKIE, "", { path: "/", maxAge: 0 });
    res.cookies.set(DISCORD_USER_COOKIE, JSON.stringify(discordProfilePayload), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Number(tokenData.expires_in || 60 * 60 * 24 * 7),
    });
    return res;
  } catch (err) {
    return NextResponse.redirect(
      `${status.appUrl}${returnTo}?discord_error=${encodeURIComponent(
        err instanceof Error ? err.message : "Discord OAuth2 callback error."
      )}`
    );
  }
}
