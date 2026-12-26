import { NextResponse } from "next/server";
import { fetchWithRetry } from "@/lib/http-retry";
import { extractYouTubeVideoId } from "@/lib/utils";
import type { GiveawayComment } from "@/lib/types";

interface LiveChatRawItem {
  id: string;
  snippet?: {
    type?: string;
    publishedAt?: string;
    displayMessage?: string;
    textMessageDetails?: { messageText?: string };
  };
  authorDetails?: {
    channelId?: string;
    channelUrl?: string;
    displayName?: string;
    profileImageUrl?: string;
    isChatModerator?: boolean;
    isChatSponsor?: boolean;
    isChatOwner?: boolean;
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawUrl = String(body?.url || "").trim();
    const knownLiveChatId = String(body?.liveChatId || "").trim();
    const pageToken = body?.pageToken ? String(body.pageToken) : undefined;
    const videoId = extractYouTubeVideoId(rawUrl);

    if (!videoId && !knownLiveChatId) {
      return NextResponse.json(
        { error: "Please enter a valid YouTube Live Stream URL or Video ID." },
        { status: 400 }
      );
    }

    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        configured: false,
        videoId,
        message:
          "YOUTUBE_API_KEY is not configured on this server. Add it to .env.local or paste live chat participants below.",
      });
    }

    let liveChatId = knownLiveChatId;
    let videoTitle: string | undefined;
    let videoThumbnail: string | undefined;
    let channelTitle: string | undefined;
    let channelId: string | undefined;

    if (!liveChatId && videoId) {
      const videoRes = await fetchWithRetry(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet,liveStreamingDetails&id=${encodeURIComponent(
          videoId
        )}&key=${encodeURIComponent(apiKey)}`
      );

      if (!videoRes.ok) {
        const errText = await videoRes.text();
        return NextResponse.json(
          {
            configured: true,
            error: `YouTube Live video lookup failed (${videoRes.status}): ${errText.slice(0, 160)}`,
          },
          { status: 502 }
        );
      }

      const videoData = await videoRes.json();
      const item = videoData.items?.[0];
      if (!item) {
        return NextResponse.json(
          { error: `No YouTube stream found for ID ${videoId}.` },
          { status: 404 }
        );
      }

      videoTitle = item.snippet?.title;
      channelTitle = item.snippet?.channelTitle;
      channelId = item.snippet?.channelId;
      videoThumbnail =
        item.snippet?.thumbnails?.maxres?.url ||
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        undefined;

      liveChatId = item.liveStreamingDetails?.activeLiveChatId || "";

      if (!liveChatId) {
        return NextResponse.json({
          configured: true,
          isLive: false,
          videoId,
          videoTitle,
          videoThumbnail,
          channelTitle,
          channelId,
          comments: [],
          message:
            item.liveStreamingDetails?.actualEndTime
              ? "This YouTube Live stream has ended, so activeLiveChatId is closed by YouTube. Use Video Comments Picker or paste chat logs below."
              : "Active live chat is not enabled or this video is not currently live on YouTube.",
        });
      }
    }

    const chatParams = new URLSearchParams({
      liveChatId,
      part: "snippet,authorDetails",
      maxResults: "200",
      key: apiKey,
    });
    if (pageToken) chatParams.set("pageToken", pageToken);

    const chatRes = await fetchWithRetry(
      `https://www.googleapis.com/youtube/v3/liveChat/messages?${chatParams.toString()}`
    );
    const chatData = await chatRes.json().catch(() => null);

    if (!chatRes.ok || chatData?.error) {
      return NextResponse.json(
        {
          configured: true,
          isLive: false,
          error:
            chatData?.error?.message ||
            `YouTube Live Chat API error (${chatRes.status}).`,
        },
        { status: chatRes.status === 403 ? 403 : 502 }
      );
    }

    const comments: GiveawayComment[] = [];
    for (const raw of (chatData.items || []) as LiveChatRawItem[]) {
      const msgText =
        raw.snippet?.textMessageDetails?.messageText ||
        raw.snippet?.displayMessage ||
        "";
      const authorName = raw.authorDetails?.displayName || "";
      if (!msgText.trim() || !authorName) continue;

      const chId = raw.authorDetails?.channelId || undefined;
      comments.push({
        id: raw.id,
        externalCommentId: raw.id,
        authorChannelId: chId,
        platformAccountId: chId,
        username: authorName.startsWith("@") ? authorName : `@${authorName}`,
        displayName: authorName,
        avatarUrl: raw.authorDetails?.profileImageUrl,
        profileUrl:
          raw.authorDetails?.channelUrl ||
          (chId ? `https://www.youtube.com/channel/${encodeURIComponent(chId)}` : undefined),
        directCommentUrl: videoId
          ? `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
          : undefined,
        commentText: msgText.trim(),
        commentedAt: raw.snippet?.publishedAt || new Date().toISOString(),
      });
    }

    return NextResponse.json({
      configured: true,
      isLive: true,
      videoId,
      liveChatId,
      videoTitle,
      videoThumbnail,
      channelTitle,
      channelId,
      pollingIntervalMillis: Math.max(
        3000,
        Number(chatData.pollingIntervalMillis || 4000)
      ),
      nextPageToken: chatData.nextPageToken || null,
      comments,
      dataSource: "official_api",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to poll YouTube Live chat.",
      },
      { status: 500 }
    );
  }
}
