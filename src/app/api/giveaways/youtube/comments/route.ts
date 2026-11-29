import { NextResponse } from "next/server";
import { extractYouTubeVideoId } from "@/lib/utils";
import type { GiveawayComment } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const urlOrId = String(body?.url || "");
    const maxPages = Math.min(Number(body?.maxPages || 3), 5);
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

    // Fetch video snippet metadata
    const videoRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${encodeURIComponent(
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
        const err = await res.text();
        return NextResponse.json(
          {
            configured: true,
            error: `YouTube commentThreads.list error (${res.status}): ${err.slice(0, 180)}`,
          },
          { status: 502 }
        );
      }

      const data = await res.json();
      for (const item of data.items || []) {
        const top = item.snippet?.topLevelComment;
        const s = top?.snippet;
        if (!s) continue;
        comments.push({
          id: top.id,
          externalCommentId: top.id,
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

    return NextResponse.json({
      configured: true,
      videoId,
      videoTitle: videoItem.snippet?.title,
      channelTitle: videoItem.snippet?.channelTitle,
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
