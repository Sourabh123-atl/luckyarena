import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getIntegrationStatus } from "@/lib/env";
import { extractInstagramShortcode } from "@/lib/utils";
import { IG_TOKEN_COOKIE } from "@/app/api/auth/instagram/callback/route";

export async function GET() {
  const status = getIntegrationStatus();
  const cookieStore = await cookies();
  const hasToken = Boolean(cookieStore.get(IG_TOKEN_COOKIE)?.value);

  if (!status.metaInstagram) {
    return NextResponse.json({
      configured: false,
      connected: false,
      message:
        "META_APP_ID and META_APP_SECRET are not configured on this server. Add Meta OAuth credentials for Instagram Professional accounts to fetch live comments from a post link, or test using the Sample Dataset / Quick Paste option.",
    });
  }

  const redirectUri =
    process.env.META_REDIRECT_URI ||
    `${status.appUrl}/api/auth/instagram/callback`;
  const authUrl = `https://www.facebook.com/v21.0/dialog/oauth?client_id=${encodeURIComponent(
    process.env.META_APP_ID!
  )}&redirect_uri=${encodeURIComponent(
    redirectUri
  )}&scope=instagram_basic,instagram_manage_comments,pages_show_list&response_type=code`;

  return NextResponse.json({
    configured: true,
    connected: hasToken,
    oauthUrl: authUrl,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawUrl = String(body?.url || "").trim();
    const directMediaId = String(body?.mediaId || "").trim();
    const maxPages = Math.min(Math.max(1, Number(body?.maxPages || 3)), 5);
    const initialAfter = body?.after ? String(body.after) : undefined;

    const shortcode = rawUrl ? extractInstagramShortcode(rawUrl) : null;
    if (rawUrl && !shortcode && !directMediaId) {
      return NextResponse.json(
        {
          error:
            "Please enter a valid Instagram Post or Reel URL (e.g. https://www.instagram.com/p/... or /reel/...).",
        },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    const accessToken =
      String(body?.accessToken || "").trim() ||
      cookieStore.get(IG_TOKEN_COOKIE)?.value ||
      "";

    if (!process.env.META_APP_ID || !process.env.META_APP_SECRET) {
      return NextResponse.json({
        configured: false,
        shortcode,
        message:
          "META_APP_ID and META_APP_SECRET are not configured on this server. Configure Meta OAuth to fetch live comments for this Instagram URL, or load a Sample Dataset / Paste comments below.",
      });
    }

    if (!accessToken) {
      return NextResponse.json({
        configured: true,
        needsOAuth: true,
        shortcode,
        message:
          "Connect your Instagram Professional (Creator/Business) account via Meta OAuth first so LuckyArena can resolve this post link via the official Graph API.",
      });
    }

    let resolvedMediaId = directMediaId;
    let postCaption: string | undefined;
    let postPermalink: string | undefined;
    let igUsername: string | undefined;

    // Resolve Instagram post/reel link shortcode to authorized Graph API media ID
    if (!resolvedMediaId && shortcode) {
      const pagesRes = await fetch(
        `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(
          accessToken
        )}`,
        { cache: "no-store" }
      );
      const pagesData = await pagesRes.json();
      if (!pagesRes.ok || pagesData?.error) {
        return NextResponse.json(
          {
            configured: true,
            error:
              pagesData?.error?.message ||
              "Failed to read linked Facebook Pages from Meta Graph API.",
          },
          { status: 502 }
        );
      }

      const igAccount = (pagesData.data || []).find(
        (p: { instagram_business_account?: { id: string; username?: string } }) =>
          p.instagram_business_account?.id
      )?.instagram_business_account;

      if (!igAccount?.id) {
        return NextResponse.json(
          {
            configured: true,
            error:
              "No Instagram Professional account linked to your Facebook Page was found.",
          },
          { status: 400 }
        );
      }
      igUsername = igAccount.username ? `@${igAccount.username}` : undefined;

      let matched: {
        id: string;
        caption?: string;
        permalink?: string;
        shortcode?: string;
      } | undefined;
      let mediaPageUrl: string | undefined = `https://graph.facebook.com/v21.0/${encodeURIComponent(
        igAccount.id
      )}/media?fields=id,caption,permalink,shortcode&limit=50&access_token=${encodeURIComponent(
        accessToken
      )}`;
      let mediaBatches = 0;

      while (mediaPageUrl && mediaBatches < 4 && !matched) {
        const mediaRes: Response = await fetch(mediaPageUrl, { cache: "no-store" });
        const mediaData = (await mediaRes.json()) as {
          data?: Array<{
            id: string;
            caption?: string;
            permalink?: string;
            shortcode?: string;
          }>;
          paging?: { next?: string };
          error?: { message?: string };
        };
        if (!mediaRes.ok || mediaData?.error) {
          return NextResponse.json(
            {
              configured: true,
              error:
                mediaData?.error?.message ||
                "Failed to fetch Instagram media list from Meta Graph API.",
            },
            { status: 502 }
          );
        }
        matched = (mediaData.data || []).find(
          (m) =>
            m.shortcode === shortcode ||
            (m.permalink && m.permalink.includes(shortcode))
        );
        mediaPageUrl = mediaData?.paging?.next;
        mediaBatches += 1;
      }

      if (!matched) {
        return NextResponse.json(
          {
            configured: true,
            error: `Post "${shortcode}" was not found on your connected Professional account (${igUsername || "Instagram"}). Meta Graph API only allows fetching comments from posts owned by your connected Creator/Business account.`,
          },
          { status: 404 }
        );
      }
      resolvedMediaId = matched.id;
      postCaption = matched.caption;
      postPermalink = matched.permalink;
    }

    if (!resolvedMediaId) {
      return NextResponse.json(
        {
          configured: true,
          error: "Enter an Instagram Post/Reel URL or select an authorized post.",
        },
        { status: 400 }
      );
    }

    const comments: Array<{
      id: string;
      externalCommentId: string;
      username: string;
      commentText: string;
      commentedAt: string;
    }> = [];
    let afterCursor = initialAfter;
    let pagesFetched = 0;

    while (pagesFetched < maxPages) {
      const params = new URLSearchParams({
        fields: "id,text,username,timestamp",
        limit: "100",
        access_token: accessToken,
      });
      if (afterCursor) params.set("after", afterCursor);

      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(
          resolvedMediaId
        )}/comments?${params.toString()}`,
        { cache: "no-store" }
      );

      if (!res.ok) {
        const errText = await res.text();
        return NextResponse.json(
          {
            configured: true,
            error: `Instagram Graph API error (${res.status}): ${errText.slice(0, 180)}`,
          },
          { status: 502 }
        );
      }

      const data = await res.json();
      for (const c of data.data || []) {
        comments.push({
          id: c.id,
          externalCommentId: c.id,
          username: c.username ? `@${c.username}` : "@instagram_user",
          commentText: c.text || "",
          commentedAt: c.timestamp || new Date().toISOString(),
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
      shortcode,
      mediaId: resolvedMediaId,
      postCaption,
      postPermalink,
      igUsername,
      comments,
      hasMorePages: Boolean(afterCursor),
      nextCursor: afterCursor || null,
      dataSource: "official_api",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch Instagram comments." },
      { status: 500 }
    );
  }
}
