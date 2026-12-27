import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { fetchWithRetry } from "@/lib/http-retry";
import { getIntegrationStatus } from "@/lib/env";
import { extractInstagramShortcode } from "@/lib/utils";
import type { GiveawayComment } from "@/lib/types";
import {
  IG_HOST_COOKIE,
  IG_TOKEN_COOKIE,
} from "@/app/api/auth/instagram/callback/route";

function isTokenExpired(
  status: number,
  errPayload?: { error?: { code?: number; error_subcode?: number } } | null
): boolean {
  const code = errPayload?.error?.code;
  const sub = errPayload?.error?.error_subcode;
  return status === 401 || code === 190 || sub === 463 || sub === 467;
}

function expiredTokenResponse(message?: string) {
  const res = NextResponse.json(
    {
      configured: true,
      tokenExpired: true,
      needsOAuth: true,
      error:
        message ||
        "Your Instagram OAuth token expired or was revoked. Reconnect your Instagram Professional account.",
    },
    { status: 401 }
  );
  res.cookies.set(IG_TOKEN_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  res.cookies.set(IG_HOST_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}

export async function GET() {
  const status = getIntegrationStatus();
  const cookieStore = await cookies();
  const hasToken = Boolean(cookieStore.get(IG_TOKEN_COOKIE)?.value);

  if (!status.metaInstagram) {
    return NextResponse.json({
      configured: false,
      connected: false,
      message:
        "Add META_APP_ID + META_APP_SECRET (or INSTAGRAM_APP_ID + INSTAGRAM_APP_SECRET) on this server to enable 1-click Connect Account OAuth, or use a Meta Access Token / Paste Comments below.",
    });
  }

  const redirectUri =
    process.env.META_REDIRECT_URI ||
    `${status.appUrl}/api/auth/instagram/callback`;
  const metaConfigId = process.env.META_LOGIN_CONFIG_ID?.trim();

  const fbAuthUrl =
    process.env.META_APP_ID && process.env.META_APP_SECRET
      ? metaConfigId
        ? `https://www.facebook.com/v21.0/dialog/oauth?client_id=${encodeURIComponent(
            process.env.META_APP_ID
          )}&config_id=${encodeURIComponent(
            metaConfigId
          )}&display=popup&override_default_response_type=true&redirect_uri=${encodeURIComponent(
            redirectUri
          )}&response_type=code`
        : `https://www.facebook.com/v21.0/dialog/oauth?client_id=${encodeURIComponent(
            process.env.META_APP_ID
          )}&redirect_uri=${encodeURIComponent(
            redirectUri
          )}&scope=instagram_basic,instagram_manage_comments,pages_show_list&response_type=code`
      : null;

  const igAppId = process.env.INSTAGRAM_APP_ID;
  const igLoginUrl =
    igAppId && process.env.INSTAGRAM_APP_SECRET
      ? `https://www.instagram.com/oauth/authorize?client_id=${encodeURIComponent(
        igAppId
      )}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}&scope=instagram_business_basic,instagram_business_manage_comments&response_type=code&state=ig_login`
      : null;

  return NextResponse.json({
    configured: true,
    connected: hasToken,
    oauthUrl: igLoginUrl || fbAuthUrl,
    fbAuthUrl,
    igLoginUrl,
  });
}

interface GraphMediaItem {
  id: string;
  caption?: string;
  permalink?: string;
  shortcode?: string;
  media_url?: string;
  thumbnail_url?: string;
  comments_count?: number;
}

async function findMediaByShortcode(
  baseUrl: string,
  mediaEdge: string,
  shortcode: string,
  accessToken: string
): Promise<{
  media?: GraphMediaItem;
  error?: string;
}> {
  let mediaPageUrl: string | undefined = `${baseUrl}/${mediaEdge}?fields=id,caption,permalink,shortcode,media_url,thumbnail_url,comments_count&limit=50&access_token=${encodeURIComponent(
    accessToken
  )}`;
  let batches = 0;

  while (mediaPageUrl && batches < 4) {
    const mediaRes: Response = await fetchWithRetry(mediaPageUrl);
    const mediaData = (await mediaRes.json()) as {
      data?: GraphMediaItem[];
      paging?: { next?: string };
      error?: { message?: string; code?: number; error_subcode?: number };
    };
    if (isTokenExpired(mediaRes.status, mediaData)) {
      return { error: "__TOKEN_EXPIRED__" };
    }
    if (!mediaRes.ok || mediaData?.error) {
      return {
        error:
          mediaData?.error?.message ||
          "Failed to fetch Instagram media list from Meta Graph API.",
      };
    }

    const found = (mediaData.data || []).find(
      (m) =>
        m.shortcode === shortcode ||
        (m.permalink && m.permalink.includes(shortcode))
    );
    if (found) return { media: found };

    mediaPageUrl = mediaData?.paging?.next;
    batches += 1;
  }

  return {};
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawUrl = String(body?.url || "").trim();
    const directMediaId = String(body?.mediaId || "").trim();
    const maxPages = Math.min(Math.max(1, Number(body?.maxPages || 5)), 25);
    const includeReplies = Boolean(body?.includeReplies);
    const initialAfter = body?.after ? String(body.after) : undefined;

    let shortcode = rawUrl ? extractInstagramShortcode(rawUrl) : null;
    // Unwrap Instagram `/share/...` links via HTTP Location redirect header when available
    if (rawUrl && rawUrl.includes("/share/")) {
      try {
        const redirectRes = await fetch(rawUrl, {
          method: "HEAD",
          redirect: "manual",
          signal: AbortSignal.timeout(1100),
        });
        const location = redirectRes.headers.get("location");
        if (location) {
          const resolved = extractInstagramShortcode(location);
          if (resolved) shortcode = resolved;
        }
      } catch {
        // Keep parsed `/share/` code if direct redirect check times out or blocks
      }
    }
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
    const status = getIntegrationStatus();

    if (!accessToken) {
      if (!status.metaInstagram) {
        return NextResponse.json({
          configured: false,
          shortcode,
          message:
            "Instagram OAuth credentials are not configured on this server. Add INSTAGRAM_APP_ID + INSTAGRAM_APP_SECRET (or META_APP_ID + META_APP_SECRET), paste a Meta Graph API Access Token, or paste comments below.",
        });
      }

      return NextResponse.json({
        configured: true,
        needsOAuth: true,
        shortcode,
        message:
          "Connect your Instagram Professional (Creator/Business) account via OAuth or paste an Access Token to pull live comments from this link.",
      });
    }

    let resolvedMediaId = directMediaId;
    let postCaption: string | undefined;
    let postPermalink: string | undefined;
    let postThumbnailUrl: string | undefined;
    let commentsCountStat: number | undefined;
    let igUsername: string | undefined;
    const cookieHost = cookieStore.get(IG_HOST_COOKIE)?.value;
    let graphHost: "facebook" | "instagram" =
      body?.graphHost === "instagram" ||
        (!body?.graphHost && cookieHost === "instagram")
        ? "instagram"
        : "facebook";
    let graphBase =
      graphHost === "instagram"
        ? "https://graph.instagram.com/v21.0"
        : "https://graph.facebook.com/v21.0";

    // Resolve Instagram post/reel link shortcode via Facebook Graph API or Instagram Login API
    if (!resolvedMediaId && shortcode) {
      const pagesRes = await fetchWithRetry(
        `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(
          accessToken
        )}`
      );
      const pagesData = await pagesRes.json();
      if (isTokenExpired(pagesRes.status, pagesData)) {
        return expiredTokenResponse(pagesData?.error?.message);
      }
      const igAccount = !pagesData?.error
        ? (pagesData.data || []).find(
          (p: {
            instagram_business_account?: { id: string; username?: string };
          }) => p.instagram_business_account?.id
        )?.instagram_business_account
        : undefined;

      if (igAccount?.id) {
        graphBase = "https://graph.facebook.com/v21.0";
        graphHost = "facebook";
        igUsername = igAccount.username ? `@${igAccount.username}` : undefined;
        const result = await findMediaByShortcode(
          graphBase,
          `${encodeURIComponent(igAccount.id)}/media`,
          shortcode,
          accessToken
        );
        if (result.error === "__TOKEN_EXPIRED__") {
          return expiredTokenResponse();
        }
        if (result.error) {
          return NextResponse.json(
            { configured: true, error: result.error },
            { status: 502 }
          );
        }
        if (!result.media) {
          return NextResponse.json(
            {
              configured: true,
              error: `Post "${shortcode}" was not found on your connected Professional account (${igUsername || "Instagram"}). Meta Graph API only allows fetching comments from posts owned by your connected Creator/Business account.`,
            },
            { status: 404 }
          );
        }
        resolvedMediaId = result.media.id;
        postCaption = result.media.caption;
        postPermalink = result.media.permalink;
        postThumbnailUrl =
          result.media.thumbnail_url || result.media.media_url;
        commentsCountStat = result.media.comments_count;
      } else {
        // Fallback: Try official Instagram API with Instagram Login (graph.instagram.com)
        const meRes = await fetchWithRetry(
          `https://graph.instagram.com/v21.0/me?fields=user_id,username&access_token=${encodeURIComponent(
            accessToken
          )}`
        );
        const meData = await meRes.json();
        if (isTokenExpired(meRes.status, meData)) {
          return expiredTokenResponse(meData?.error?.message);
        }

        if (!meRes.ok || meData?.error) {
          const detail =
            pagesData?.error?.message ||
            meData?.error?.message ||
            "No Instagram Professional account linked to this token was found.";
          return NextResponse.json(
            { configured: true, error: detail },
            { status: 400 }
          );
        }

        graphBase = "https://graph.instagram.com/v21.0";
        graphHost = "instagram";
        igUsername = meData.username ? `@${meData.username}` : undefined;

        const result = await findMediaByShortcode(
          graphBase,
          "me/media",
          shortcode,
          accessToken
        );
        if (result.error === "__TOKEN_EXPIRED__") {
          return expiredTokenResponse();
        }
        if (result.error) {
          return NextResponse.json(
            { configured: true, error: result.error },
            { status: 502 }
          );
        }
        if (!result.media) {
          return NextResponse.json(
            {
              configured: true,
              error: `Post "${shortcode}" was not found on ${igUsername || "your Instagram account"}. Meta only returns comments for posts owned by the connected Professional account.`,
            },
            { status: 404 }
          );
        }
        resolvedMediaId = result.media.id;
        postCaption = result.media.caption;
        postPermalink = result.media.permalink;
        postThumbnailUrl =
          result.media.thumbnail_url || result.media.media_url;
        commentsCountStat = result.media.comments_count;
      }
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

    const comments: GiveawayComment[] = [];
    let afterCursor = initialAfter;
    let pagesFetched = 0;

    while (pagesFetched < maxPages) {
      const params = new URLSearchParams({
        fields: includeReplies
          ? "id,text,username,timestamp,replies{id,text,username,timestamp}"
          : "id,text,username,timestamp",
        limit: "100",
        access_token: accessToken,
      });
      if (afterCursor) params.set("after", afterCursor);

      const res = await fetchWithRetry(
        `${graphBase}/${encodeURIComponent(
          resolvedMediaId
        )}/comments?${params.toString()}`
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        if (isTokenExpired(res.status, errData)) {
          return expiredTokenResponse(errData?.error?.message);
        }
        const errMsg =
          errData?.error?.message || `Instagram Graph API error (${res.status})`;
        return NextResponse.json(
          {
            configured: true,
            error: errMsg,
          },
          { status: 502 }
        );
      }

      const data = await res.json();
      for (const c of data.data || []) {
        const cleanUser = c.username ? String(c.username).replace(/^@/, "") : "";
        comments.push({
          id: c.id,
          externalCommentId: c.id,
          directCommentUrl:
            postPermalink ||
            (rawUrl ? rawUrl : undefined) ||
            (shortcode ? `https://www.instagram.com/p/${shortcode}/` : undefined),
          profileUrl: cleanUser
            ? `https://www.instagram.com/${encodeURIComponent(cleanUser)}/`
            : undefined,
          username: cleanUser ? `@${cleanUser}` : "@instagram_user",
          commentText: c.text || "",
          commentedAt: c.timestamp || new Date().toISOString(),
        });
        if (includeReplies && Array.isArray(c.replies?.data)) {
          for (const rep of c.replies.data) {
            const repUser = rep.username
              ? String(rep.username).replace(/^@/, "")
              : "";
            comments.push({
              id: rep.id,
              externalCommentId: rep.id,
              directCommentUrl:
                postPermalink ||
                (rawUrl ? rawUrl : undefined) ||
                (shortcode ? `https://www.instagram.com/p/${shortcode}/` : undefined),
              profileUrl: repUser
                ? `https://www.instagram.com/${encodeURIComponent(repUser)}/`
                : undefined,
              username: repUser ? `@${repUser}` : "@instagram_user",
              commentText: rep.text || "",
              commentedAt: rep.timestamp || new Date().toISOString(),
              isReply: true,
              parentCommentId: c.id,
            });
          }
        }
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
      graphHost,
      postCaption,
      postPermalink,
      postThumbnailUrl,
      commentsCountStat: commentsCountStat ?? comments.length,
      igUsername,
      comments,
      pagesFetched,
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
