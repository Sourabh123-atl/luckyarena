import { NextResponse } from "next/server";
import { fetchWithRetry } from "@/lib/http-retry";
import type { GiveawayComment } from "@/lib/types";

interface DiscordAuthor {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
  bot?: boolean;
}

interface DiscordMessage {
  id: string;
  channel_id: string;
  content?: string;
  timestamp?: string;
  author?: DiscordAuthor;
}

function parseDiscordTarget(raw: string): {
  guildId?: string;
  channelId?: string;
  messageId?: string;
} {
  const trimmed = raw.trim();
  const linkMatch = trimmed.match(
    /discord\.com\/channels\/([^/\s]+)\/(\d+)(?:\/(\d+))?/i
  );
  if (linkMatch) {
    return {
      guildId: linkMatch[1],
      channelId: linkMatch[2],
      messageId: linkMatch[3],
    };
  }
  if (/^\d{16,22}$/.test(trimmed)) {
    return { channelId: trimmed };
  }
  return {};
}

function buildAvatar(author?: DiscordAuthor): string | undefined {
  if (!author?.id || !author.avatar) return undefined;
  return `https://cdn.discordapp.com/avatars/${author.id}/${author.avatar}.png?size=128`;
}

export async function GET() {
  return NextResponse.json({
    configured: Boolean(process.env.DISCORD_BOT_TOKEN),
    message: process.env.DISCORD_BOT_TOKEN
      ? "Discord Bot API v10 is configured on this server."
      : "DISCORD_BOT_TOKEN is not set on server. Paste a temporary Discord Bot Token for live channel/reaction fetching, or run Guess the Number / Chat Paste / Mini-Game rooms directly below.",
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawTarget = String(body?.urlOrChannel || "").trim();
    const parsed = parseDiscordTarget(rawTarget);
    const channelId = String(body?.channelId || parsed.channelId || "").trim();
    const messageId = String(body?.messageId || parsed.messageId || "").trim();
    const guildId = parsed.guildId || "@me";
    const mode = String(body?.mode || (messageId ? "reactions" : "messages"));
    const emoji = String(body?.emoji || "🎉").trim();
    const botToken =
      String(body?.botToken || "").trim() ||
      process.env.DISCORD_BOT_TOKEN ||
      "";

    if (!channelId) {
      return NextResponse.json(
        {
          error:
            "Provide a valid Discord Channel/Message URL (discord.com/channels/...) or numeric Channel ID.",
        },
        { status: 400 }
      );
    }

    if (!botToken) {
      return NextResponse.json({
        configured: false,
        channelId,
        messageId: messageId || null,
        message:
          "DISCORD_BOT_TOKEN is not configured on this server. Provide a Bot Token with Read Message History, or import Discord chat/participants below.",
      });
    }

    const headers = {
      Authorization: `Bot ${botToken}`,
      "Content-Type": "application/json",
    };

    if (mode === "reactions" && messageId) {
      const encodedEmoji = encodeURIComponent(emoji);
      const allUsers: DiscordAuthor[] = [];
      const seenUserIds = new Set<string>();
      let afterId: string | undefined;
      let pagesFetched = 0;

      while (pagesFetched < 15) {
        const qp = new URLSearchParams({ limit: "100" });
        if (afterId) qp.set("after", afterId);

        const res = await fetchWithRetry(
          `https://discord.com/api/v10/channels/${encodeURIComponent(
            channelId
          )}/messages/${encodeURIComponent(
            messageId
          )}/reactions/${encodedEmoji}?${qp.toString()}`,
          { headers }
        );

        const data = await res.json().catch(() => null);
        if (!res.ok || !Array.isArray(data)) {
          if (pagesFetched > 0) break;
          return NextResponse.json(
            {
              configured: true,
              error:
                data?.message ||
                `Discord API error (${res.status}) while loading reactions.`,
            },
            { status: res.status === 401 ? 401 : 502 }
          );
        }

        const batch = data as DiscordAuthor[];
        for (const u of batch) {
          if (!u?.id || seenUserIds.has(u.id)) continue;
          seenUserIds.add(u.id);
          allUsers.push(u);
        }
        pagesFetched += 1;
        if (batch.length < 100) break;
        afterId = batch[batch.length - 1]?.id;
        if (!afterId) break;
      }

      const comments: GiveawayComment[] = allUsers
        .filter((u) => !u.bot)
        .map((u) => ({
          id: `dc-react-${u.id}`,
          externalCommentId: `${messageId}-${u.id}`,
          platformAccountId: u.id,
          username: `@${u.username}`,
          displayName: u.global_name || u.username,
          avatarUrl: buildAvatar(u),
          directCommentUrl: `https://discord.com/channels/${guildId}/${channelId}/${messageId}`,
          commentText: `Reacted ${emoji} on Discord giveaway message`,
          commentedAt: new Date().toISOString(),
        }));

      return NextResponse.json({
        configured: true,
        mode: "reactions",
        channelId,
        messageId,
        pagesFetched,
        comments,
        dataSource: "official_api",
      });
    }

    const allMessages: DiscordMessage[] = [];
    const seenMessageIds = new Set<string>();
    let beforeId: string | undefined;
    let pagesFetched = 0;

    while (pagesFetched < 15) {
      const qp = new URLSearchParams({ limit: "100" });
      if (beforeId) qp.set("before", beforeId);

      const msgRes = await fetchWithRetry(
        `https://discord.com/api/v10/channels/${encodeURIComponent(
          channelId
        )}/messages?${qp.toString()}`,
        { headers }
      );
      const msgData = await msgRes.json().catch(() => null);

      if (!msgRes.ok || !Array.isArray(msgData)) {
        if (pagesFetched > 0) break;
        return NextResponse.json(
          {
            configured: true,
            error:
              msgData?.message ||
              `Discord API error (${msgRes.status}) while reading channel messages.`,
          },
          { status: msgRes.status === 401 ? 401 : 502 }
        );
      }

      const batch = msgData as DiscordMessage[];
      for (const m of batch) {
        if (!m?.id || seenMessageIds.has(m.id)) continue;
        seenMessageIds.add(m.id);
        allMessages.push(m);
      }
      pagesFetched += 1;
      if (batch.length < 100) break;
      beforeId = batch[batch.length - 1]?.id;
      if (!beforeId) break;
    }

    const comments: GiveawayComment[] = allMessages
      .filter((m) => !m.author?.bot && (m.content || "").trim().length > 0)
      .map((m) => ({
        id: m.id,
        externalCommentId: m.id,
        platformAccountId: m.author?.id,
        username: `@${m.author?.username || "discord_user"}`,
        displayName: m.author?.global_name || m.author?.username || "Member",
        avatarUrl: buildAvatar(m.author),
        directCommentUrl: `https://discord.com/channels/${guildId}/${channelId}/${m.id}`,
        commentText: m.content || "",
        commentedAt: m.timestamp || new Date().toISOString(),
      }));

    return NextResponse.json({
      configured: true,
      mode: "messages",
      channelId,
      pagesFetched,
      comments,
      dataSource: "official_api",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to query Discord API.",
      },
      { status: 500 }
    );
  }
}
