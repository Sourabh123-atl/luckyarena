import { NextResponse } from "next/server";
import { extractYouTubeVideoId } from "@/lib/utils";
import type { GiveawayComment } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const urlOrId = String(body?.url || "");
    const maxPages = Math.min(Math.max(1, Number(body?.maxPages || 5)), 10);
    const initialPageToken = body?.pageToken ? String(body.pageToken) : undefined;
    const videoId = extractYouTubeVideoId(urlOrId);

    if (!videoId) {
      return NextResponse.json(
        { error: "Please enter a valid YouTube video URL or 11-character Video ID." },
        { status: 400 }
      );
    }

    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          configured: false,
          videoId,
          message:
            "YOUTUBE_API_KEY is not configured on this server. Add it to .env.local to fetch live comments via YouTube Data API v3, or use CSV / Sample Dataset mode below.",
        },
        { status: 200 }
      );
    }

    // Fetch video snippet, status & liveStreamingDetails metadata
    const videoRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,status,liveStreamingDetails&id=${encodeURIComponent(
        videoId
      )}&key=${encodeURIComponent(apiKey)}`,
      { cache: "no-store" }
    );

    if (!videoRes.ok) {
      const errText = await videoRes.text();
      return NextResponse.json(
        {
          configured: true,
          error: `YouTube Data API error (${videoRes.status}): ${errText.slice(0, 180)}`,
        },
        { status: 502 }
      );
    }

    const videoJson = await videoRes.json();
    const videoItem = videoJson.items?.[0];
    if (!videoItem) {
      return NextResponse.json(
        { error: `No public YouTube video found for ID ${videoId}.` },
        { status: 404 }
      );
    }

    const comments: GiveawayComment[] = [];
    let pageToken: string | undefined = initialPageToken;
    let pagesFetched = 0;

    while (pagesFetched < maxPages) {
      const params = new URLSearchParams({
        part: "snippet",
        videoId,
        maxResults: "100",
        textFormat: "plainText",
        key: apiKey,
      });
      if (pageToken) params.set("pageToken", pageToken);

      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/commentThreads?${params.toString()}`,
        { cache: "no-store" }
      );

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        const reason = errJson?.error?.errors?.[0]?.reason || "";
        const apiMessage =
          errJson?.error?.message || `YouTube API error (${res.status})`;

        // Try fallback via allThreadsRelatedToChannelId when direct videoId returns 403
        if (res.status === 403 && videoItem.snippet?.channelId && !initialPageToken) {
          const chRes = await fetch(
            `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&allThreadsRelatedToChannelId=${encodeURIComponent(
              videoItem.snippet.channelId
            )}&maxResults=100&textFormat=plainText&key=${encodeURIComponent(apiKey)}`,
            { cache: "no-store" }
          );
          if (chRes.ok) {
            const chData = await chRes.json();
            const matched = (chData.items || []).filter(
              (item: { snippet?: { videoId?: string } }) =>
                item.snippet?.videoId === videoId
            );
            if (matched.length > 0) {
              for (const item of matched) {
                const top = item.snippet?.topLevelComment;
                const s = top?.snippet;
                if (!s) continue;
                const authorChId = s.authorChannelId?.value || undefined;
                comments.push({
                  id: top.id,
                  externalCommentId: top.id,
                  authorChannelId: authorChId,
                  platformAccountId: authorChId,
                  directCommentUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(
                    videoId
                  )}&lc=${encodeURIComponent(top.id)}`,
                  profileUrl: authorChId
                    ? `https://www.youtube.com/channel/${encodeURIComponent(
                      authorChId
                    )}`
                    : undefined,
                  username: s.authorDisplayName || "YouTube User",
                  displayName: s.authorDisplayName || "YouTube User",
                  avatarUrl: s.authorProfileImageUrl,
                  commentText: s.textDisplay || "",
                  commentedAt: s.publishedAt || new Date().toISOString(),
                  likeCount: Number(s.likeCount || 0),
                });
              }
              return NextResponse.json({
                configured: true,
                videoId,
                videoTitle: videoItem.snippet?.title,
                channelId: videoItem.snippet?.channelId,
                channelTitle: videoItem.snippet?.channelTitle,
                totalCommentCountStat: comments.length,
                comments,
                hasMorePages: false,
                nextPageToken: null,
                dataSource: "official_api",
              });
            }
          }
        }

        const friendlyError =
          reason === "commentsDisabled"
            ? `Comments are disabled on "${videoItem.snippet?.title || videoId}".`
            : res.status === 403 && videoItem.liveStreamingDetails
              ? `YouTube restricts Data API v3 comment retrieval (403 forbidden) on this finished livestream ("${videoItem.snippet?.title}"). Standard videos/Shorts on this channel work directly, or you can paste/import entries via CSV below.`
              : res.status === 403
                ? `YouTube restricted API comment access (403 ${reason || "forbidden"}) for "${videoItem.snippet?.title || videoId}". Try another video on the channel or use CSV Import below.`
                : `YouTube commentThreads.list error (${res.status}): ${apiMessage}`;

        return NextResponse.json(
          {
            configured: true,
            videoTitle: videoItem.snippet?.title,
            channelTitle: videoItem.snippet?.channelTitle,
            error: friendlyError,
          },
          { status: res.status === 403 ? 403 : 502 }
        );
      }

      const data = await res.json();
      for (const item of data.items || []) {
        const top = item.snippet?.topLevelComment;
        const s = top?.snippet;
        if (!s) continue;
        const authorChId = s.authorChannelId?.value || undefined;
        comments.push({
          id: top.id,
          externalCommentId: top.id,
          authorChannelId: authorChId,
          platformAccountId: authorChId,
          directCommentUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(
            videoId
          )}&lc=${encodeURIComponent(top.id)}`,
          profileUrl: authorChId
            ? `https://www.youtube.com/channel/${encodeURIComponent(authorChId)}`
            : undefined,
          username: s.authorDisplayName || "YouTube User",
          displayName: s.authorDisplayName || "YouTube User",
          avatarUrl: s.authorProfileImageUrl,
          commentText: s.textDisplay || "",
          commentedAt: s.publishedAt || new Date().toISOString(),
          likeCount: Number(s.likeCount || 0),
        });
      }

      pagesFetched += 1;
      pageToken = data.nextPageToken;
      if (!pageToken) break;
    }

    const videoThumbnail =
      videoItem.snippet?.thumbnails?.maxres?.url ||
      videoItem.snippet?.thumbnails?.high?.url ||
      videoItem.snippet?.thumbnails?.medium?.url ||
      undefined;

    let channelAvatarUrl: string | undefined;
    if (videoItem.snippet?.channelId) {
      try {
        const chAvatarRes = await fetch(
          `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${encodeURIComponent(
            videoItem.snippet.channelId
          )}&key=${encodeURIComponent(apiKey)}`,
          { cache: "no-store" }
        );
        if (chAvatarRes.ok) {
          const chAvatarJson = await chAvatarRes.json();
          channelAvatarUrl =
            chAvatarJson.items?.[0]?.snippet?.thumbnails?.default?.url ||
            chAvatarJson.items?.[0]?.snippet?.thumbnails?.medium?.url;
        }
      } catch {
        // Non-critical thumbnail enhancement
      }
    }

    return NextResponse.json({
      configured: true,
      videoId,
      videoTitle: videoItem.snippet?.title,
      videoThumbnail,
      channelId: videoItem.snippet?.channelId,
      channelTitle: videoItem.snippet?.channelTitle,
      channelAvatarUrl,
      totalCommentCountStat: Number(videoItem.statistics?.commentCount || comments.length),
      comments,
      hasMorePages: Boolean(pageToken),
      nextPageToken: pageToken || null,
      dataSource: "official_api",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process YouTube request." },
      { status: 500 }
    );
  }
}
