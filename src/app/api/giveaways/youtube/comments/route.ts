import { NextResponse } from "next/server";
import { fetchWithRetry } from "@/lib/http-retry";
import { extractYouTubeVideoId } from "@/lib/utils";
import type { GiveawayComment } from "@/lib/types";

interface YouTubeRawComment {
  id: string;
  snippet?: {
    authorChannelId?: { value?: string };
    authorDisplayName?: string;
    authorProfileImageUrl?: string;
    textDisplay?: string;
    publishedAt?: string;
    likeCount?: number;
  };
}

function mapYoutubeComment(
  raw: YouTubeRawComment,
  videoId: string,
  extra?: { isReply?: boolean; parentCommentId?: string }
): GiveawayComment | null {
  const s = raw?.snippet;
  if (!s || !raw.id) return null;
  const authorChId = s.authorChannelId?.value || undefined;
  return {
    id: raw.id,
    externalCommentId: raw.id,
    authorChannelId: authorChId,
    platformAccountId: authorChId,
    directCommentUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(
      videoId
    )}&lc=${encodeURIComponent(raw.id)}`,
    profileUrl: authorChId
      ? `https://www.youtube.com/channel/${encodeURIComponent(authorChId)}`
      : undefined,
    username: s.authorDisplayName || "YouTube User",
    displayName: s.authorDisplayName || "YouTube User",
    avatarUrl: s.authorProfileImageUrl,
    commentText: s.textDisplay || "",
    commentedAt: s.publishedAt || new Date().toISOString(),
    likeCount: Number(s.likeCount || 0),
    isReply: extra?.isReply,
    parentCommentId: extra?.parentCommentId,
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const urlOrId = String(body?.url || "");
    const maxPages = Math.min(Math.max(1, Number(body?.maxPages || 2)), 25);
    const includeReplies = Boolean(body?.includeReplies);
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

    const firstParams = new URLSearchParams({
      part: includeReplies ? "snippet,replies" : "snippet",
      videoId,
      maxResults: "100",
      textFormat: "plainText",
      key: apiKey,
    });
    if (initialPageToken) firstParams.set("pageToken", initialPageToken);

    // Run video metadata + first comments page in parallel to keep initial fetch < 1s
    const [videoRes, firstCommentsRes] = await Promise.all([
      fetchWithRetry(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,status,liveStreamingDetails&id=${encodeURIComponent(
          videoId
        )}&key=${encodeURIComponent(apiKey)}`
      ),
      fetchWithRetry(
        `https://www.googleapis.com/youtube/v3/commentThreads?${firstParams.toString()}`
      ),
    ]);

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
      let res: Response;
      if (pagesFetched === 0) {
        res = firstCommentsRes;
      } else {
        const params = new URLSearchParams({
          part: includeReplies ? "snippet,replies" : "snippet",
          videoId,
          maxResults: "100",
          textFormat: "plainText",
          key: apiKey,
        });
        if (pageToken) params.set("pageToken", pageToken);

        res = await fetchWithRetry(
          `https://www.googleapis.com/youtube/v3/commentThreads?${params.toString()}`
        );
      }

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        const reason = errJson?.error?.errors?.[0]?.reason || "";
        const apiMessage =
          errJson?.error?.message || `YouTube API error (${res.status})`;

        // Try fallback via allThreadsRelatedToChannelId when direct videoId returns 403
        if (res.status === 403 && videoItem.snippet?.channelId && !initialPageToken) {
          const chRes = await fetchWithRetry(
            `https://www.googleapis.com/youtube/v3/commentThreads?part=${
              includeReplies ? "snippet,replies" : "snippet"
            }&allThreadsRelatedToChannelId=${encodeURIComponent(
              videoItem.snippet.channelId
            )}&maxResults=100&textFormat=plainText&key=${encodeURIComponent(apiKey)}`
          );
          if (chRes.ok) {
            const chData = await chRes.json();
            const matched = (chData.items || []).filter(
              (item: { snippet?: { videoId?: string } }) =>
                item.snippet?.videoId === videoId
            );
            if (matched.length > 0) {
              for (const item of matched) {
                const top = item.snippet?.topLevelComment as YouTubeRawComment | undefined;
                if (top) {
                  const mappedTop = mapYoutubeComment(top, videoId);
                  if (mappedTop) comments.push(mappedTop);
                  if (includeReplies && Array.isArray(item.replies?.comments)) {
                    for (const reply of item.replies.comments as YouTubeRawComment[]) {
                      const mappedReply = mapYoutubeComment(reply, videoId, {
                        isReply: true,
                        parentCommentId: top.id,
                      });
                      if (mappedReply) comments.push(mappedReply);
                    }
                  }
                }
              }
              return NextResponse.json({
                configured: true,
                videoId,
                videoTitle: videoItem.snippet?.title,
                channelId: videoItem.snippet?.channelId,
                channelTitle: videoItem.snippet?.channelTitle,
                totalCommentCountStat: comments.length,
                comments,
                pagesFetched: 1,
                includeReplies,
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
            : reason === "quotaExceeded"
              ? "YouTube Data API daily quota reached. Please try again later or import exported comments via CSV."
              : res.status === 403 && videoItem.liveStreamingDetails
                ? `YouTube restricts Data API v3 comment retrieval (403 forbidden) on this finished livestream ("${videoItem.snippet?.title}"). Standard videos/Shorts on this channel work directly, or you can import entries via CSV.`
                : res.status === 403
                  ? `YouTube restricted API comment access (403 ${reason || "forbidden"}) for "${videoItem.snippet?.title || videoId}".`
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
        const top = item.snippet?.topLevelComment as YouTubeRawComment | undefined;
        if (!top) continue;
        const mappedTop = mapYoutubeComment(top, videoId);
        if (mappedTop) comments.push(mappedTop);
        if (includeReplies && Array.isArray(item.replies?.comments)) {
          for (const reply of item.replies.comments as YouTubeRawComment[]) {
            const mappedReply = mapYoutubeComment(reply, videoId, {
              isReply: true,
              parentCommentId: top.id,
            });
            if (mappedReply) comments.push(mappedReply);
          }
        }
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
        const chAvatarRes = await fetchWithRetry(
          `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${encodeURIComponent(
            videoItem.snippet.channelId
          )}&key=${encodeURIComponent(apiKey)}`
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
      videoLikeCountStat: Number(videoItem.statistics?.likeCount || 0),
      comments,
      pagesFetched,
      includeReplies,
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
