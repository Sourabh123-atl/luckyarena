import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { getSessionFromCookies } from "@/lib/auth";
import { getIntegrationStatus } from "@/lib/env";
import { fetchWithRetry } from "@/lib/http-retry";
import { appendAuditLog, readStore, writeStore } from "@/lib/store";
import { DISCORD_USER_COOKIE } from "@/app/api/auth/discord/callback/route";

interface DiscordCookieProfile {
  id: string;
  username: string;
  globalName?: string;
  avatarUrl?: string;
  guildIds?: Array<{ id: string; name: string }>;
  connectedAt?: string;
}

function parseDiscordCookie(raw?: string): DiscordCookieProfile | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DiscordCookieProfile;
  } catch {
    return null;
  }
}

export async function GET() {
  const status = getIntegrationStatus();
  const cookieStore = await cookies();
  const discordProfile = parseDiscordCookie(
    cookieStore.get(DISCORD_USER_COOKIE)?.value
  );
  const store = await readStore();
  const configuredGuildId = process.env.DISCORD_GUILD_ID || "";
  const inviteUrl =
    process.env.NEXT_PUBLIC_DISCORD_INVITE_URL ||
    store.adminSettings?.discordInviteUrl ||
    null;

  let liveGuildStats: {
    id: string;
    name: string;
    approximateMemberCount?: number;
    approximatePresenceCount?: number;
    iconUrl?: string;
  } | null = null;
  let guildError: string | null = null;

  if (configuredGuildId && process.env.DISCORD_BOT_TOKEN) {
    try {
      const gRes = await fetchWithRetry(
        `https://discord.com/api/v10/guilds/${encodeURIComponent(
          configuredGuildId
        )}?with_counts=true`,
        {
          headers: {
            Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`,
          },
        }
      );
      const gData = await gRes.json().catch(() => null);
      if (gRes.ok && gData?.id) {
        liveGuildStats = {
          id: String(gData.id),
          name: String(gData.name || "Discord Server"),
          approximateMemberCount: gData.approximate_member_count,
          approximatePresenceCount: gData.approximate_presence_count,
          iconUrl: gData.icon
            ? `https://cdn.discordapp.com/icons/${gData.id}/${gData.icon}.png?size=128`
            : undefined,
        };
      } else {
        guildError = gData?.message || "Could not load Discord server counts.";
      }
    } catch (err) {
      guildError = err instanceof Error ? err.message : "Guild lookup failed.";
    }
  }

  return NextResponse.json({
    ok: true,
    oauthConfigured: status.discordOAuth,
    botConfigured: status.discordBot,
    webhookConfigured: status.discordWebhook,
    guildIdConfigured: Boolean(configuredGuildId),
    inviteUrl,
    connectedProfile: discordProfile,
    liveGuildStats,
    guildError,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = String(body?.action || "");
    const session = await getSessionFromCookies();
    const store = await readStore();
    const nowIso = new Date().toISOString();

    if (action === "disconnect") {
      if (session?.userId) {
        store.connectedAccounts = store.connectedAccounts.filter(
          (a) => !(a.userId === session.userId && a.platform === "discord")
        );
        await writeStore(store);
      }
      const res = NextResponse.json({ ok: true, disconnected: true });
      res.cookies.set(DISCORD_USER_COOKIE, "", { path: "/", maxAge: 0 });
      return res;
    }

    if (action === "verify_member_role") {
      const cookieStore = await cookies();
      const profile = parseDiscordCookie(
        cookieStore.get(DISCORD_USER_COOKIE)?.value
      );
      const guildId = String(
        body?.guildId || process.env.DISCORD_GUILD_ID || ""
      ).trim();
      const discordUserId = String(body?.discordUserId || profile?.id || "").trim();
      const requiredRoleId = String(body?.requiredRoleId || "").trim();
      const botToken =
        String(body?.botToken || "").trim() ||
        process.env.DISCORD_BOT_TOKEN ||
        "";

      if (!guildId || !discordUserId) {
        return NextResponse.json(
          {
            error:
              "Connect Discord OAuth (or enter your Discord User ID) and provide Server Guild ID.",
          },
          { status: 400 }
        );
      }

      if (!botToken) {
        return NextResponse.json({
          configured: false,
          verified: false,
          message:
            "DISCORD_BOT_TOKEN is required to inspect Discord guild membership and roles via official Bot API.",
        });
      }

      const memberRes = await fetchWithRetry(
        `https://discord.com/api/v10/guilds/${encodeURIComponent(
          guildId
        )}/members/${encodeURIComponent(discordUserId)}`,
        {
          headers: { Authorization: `Bot ${botToken}` },
        }
      );
      const memberData = await memberRes.json().catch(() => null);

      if (!memberRes.ok || !memberData?.user) {
        return NextResponse.json(
          {
            configured: true,
            verified: false,
            error:
              memberData?.message ||
              "User is not a member of that Discord server or bot lacks access.",
          },
          { status: memberRes.status === 404 ? 404 : 400 }
        );
      }

      const roles: string[] = Array.isArray(memberData.roles)
        ? memberData.roles.map(String)
        : [];
      const roleMatched = !requiredRoleId || roles.includes(requiredRoleId);

      return NextResponse.json({
        configured: true,
        verified: roleMatched,
        inGuild: true,
        roleMatched,
        discordUsername: `@${memberData.user.username}`,
        rolesCount: roles.length,
        message: roleMatched
          ? "Verified Discord server member & role eligibility!"
          : `Member is in the Discord server, but lacks required role ID ${requiredRoleId}.`,
      });
    }

    if (action === "send_announcement") {
      const title = String(body?.title || "LuckyArena Esports Announcement").trim();
      const description = String(body?.description || "").trim();
      const announcementType = String(body?.type || "giveaway");
      const webhookUrl =
        String(body?.webhookUrl || "").trim() ||
        process.env.DISCORD_WEBHOOK_URL ||
        "";
      const channelId = String(body?.channelId || "").trim();
      const botToken =
        String(body?.botToken || "").trim() ||
        process.env.DISCORD_BOT_TOKEN ||
        "";

      if (!description) {
        return NextResponse.json(
          { error: "Announcement message cannot be empty." },
          { status: 400 }
        );
      }

      const embedPayload = {
        embeds: [
          {
            title,
            description,
            color: announcementType === "winner" ? 0x00e5ff : 0x8b5cf6,
            footer: { text: "LuckyArena Esports & Giveaways" },
            timestamp: nowIso,
          },
        ],
      };

      let deliveredVia: "webhook" | "bot_channel" | null = null;

      if (webhookUrl) {
        if (!/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//i.test(webhookUrl)) {
          return NextResponse.json(
            { error: "Invalid Discord Webhook URL format." },
            { status: 400 }
          );
        }
        const whRes = await fetchWithRetry(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(embedPayload),
        });
        if (!whRes.ok) {
          return NextResponse.json(
            { error: `Discord webhook returned status ${whRes.status}.` },
            { status: 502 }
          );
        }
        deliveredVia = "webhook";
      } else if (channelId && botToken) {
        const chRes = await fetchWithRetry(
          `https://discord.com/api/v10/channels/${encodeURIComponent(
            channelId
          )}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bot ${botToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(embedPayload),
          }
        );
        if (!chRes.ok) {
          const chErr = await chRes.json().catch(() => null);
          return NextResponse.json(
            { error: chErr?.message || `Discord channel API failed (${chRes.status}).` },
            { status: 502 }
          );
        }
        deliveredVia = "bot_channel";
      } else {
        return NextResponse.json({
          configured: false,
          error:
            "Provide a Discord Webhook URL (or configure DISCORD_WEBHOOK_URL / DISCORD_BOT_TOKEN + Channel ID).",
        });
      }

      if (!store.notifications) store.notifications = [];
      store.notifications.unshift({
        id: `notif-${randomUUID().slice(0, 8)}`,
        category: "discord",
        title,
        message: description,
        href: "/giveaways/discord",
        readByUserIds: [],
        createdAt: nowIso,
      });

      const actorUser = session?.userId
        ? store.users.find((u) => u.id === session.userId)
        : undefined;
      await appendAuditLog(store, {
        actor: actorUser?.username || session?.userId || "admin",
        action: "DISCORD_ANNOUNCEMENT_SENT",
        entityType: "discord_integration",
        entityId: deliveredVia,
        summary: `Sent Discord ${announcementType} announcement "${title}" via ${deliveredVia}.`,
      });
      await writeStore(store);

      return NextResponse.json({
        ok: true,
        deliveredVia,
        message: `Announcement sent to Discord via ${deliveredVia}!`,
      });
    }

    return NextResponse.json({ error: "Unsupported Discord action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Discord integration error." },
      { status: 500 }
    );
  }
}
