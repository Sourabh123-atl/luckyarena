import { NextResponse } from "next/server";
import { extractFacebookPostId } from "@/lib/utils";
import type { GiveawayComment } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawUrl = String(body?.url || "").trim();
    const postId = rawUrl ? extractFacebookPostId(rawUrl) : null;
    const accessToken =
      String(body?.accessToken || "").trim() ||
      process.env.META_PAGE_ACCESS_TOKEN ||
      "";
    const maxPages = Math.min(Math.max(1, Number(body?.maxPages || 10)), 25);
    const initialAfter = body?.after ? String(body.after) : undefined;

    if (rawUrl && !postId) {
      return NextResponse.json(
        {
          error:
            "Enter a valid Facebook Page Post URL or Post ID (e.g. page_id_post_id or facebook.com/.../posts/...).",
        },
        { status: 400 }
      );
    }

    if (!accessToken) {
      return NextResponse.json({
        configured: false,
        postId,
        message:
          "META_PAGE_ACCESS_TOKEN is not configured on this server. Paste a Meta Page Access Token with pages_read_engagement permission, or import comments via CSV / manual paste below.",
      });
    }

    if (!postId) {
      return NextResponse.json(
        { error: "Provide a Facebook Post URL or numeric Post ID." },
        { status: 400 }
      );
    }

    const comments: GiveawayComment[] = [];
    let afterCursor = initialAfter;
    let pagesFetched = 0;

    while (pagesFetched < maxPages) {
      const params = new URLSearchParams({
        fields: "id,message,from{id,name},created_time,like_count",
        limit: "100",
        access_token: accessToken,
      });
      if (afterCursor) params.set("after", afterCursor);

      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(
          postId
        )}/comments?${params.toString()}`,
        { cache: "no-store" }
      );
      const data = await res.json();

      if (!res.ok || data?.error) {
        return NextResponse.json(
          {
            configured: true,
            error:
              data?.error?.message ||
              `Facebook Graph API error (${res.status}) while reading comments.`,
          },
          { status: 502 }
        );
      }

      for (const c of data.data || []) {
        const name = c.from?.name || "Facebook Participant";
        comments.push({
          id: c.id,
          externalCommentId: c.id,
          platformAccountId: c.from?.id ? String(c.from.id) : undefined,
          directCommentUrl: `https://www.facebook.com/${encodeURIComponent(
            postId
          )}?comment_id=${encodeURIComponent(c.id)}`,
          profileUrl: c.from?.id
            ? `https://www.facebook.com/${encodeURIComponent(c.from.id)}`
            : undefined,
          username: name,
          displayName: name,
          commentText: c.message || "",
          commentedAt: c.created_time || new Date().toISOString(),
          likeCount: Number(c.like_count || 0),
        });
      }

      pagesFetched += 1;
      afterCursor = data.paging?.cursors?.after;
      if (!data.paging?.next || !afterCursor) {
        afterCursor = undefined;
        break;
      }
    }

    return NextResponse.json({
      configured: true,
      postId,
      pagesFetched,
      comments,
      hasMorePages: Boolean(afterCursor),
      nextCursor: afterCursor || null,
      dataSource: "official_api",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to fetch Facebook Page comments.",
      },
      { status: 500 }
    );
  }
}
