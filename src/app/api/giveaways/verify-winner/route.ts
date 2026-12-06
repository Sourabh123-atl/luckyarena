import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { extractInstagramShortcode, extractYouTubeVideoId } from "@/lib/utils";
import {
  IG_HOST_COOKIE,
  IG_TOKEN_COOKIE,
} from "@/app/api/auth/instagram/callback/route";

export interface WinnerLiveVerificationResult {
  platform: string;
  commentCheck: {
    status: "verified_live" | "deleted_or_missing" | "imported_snapshot" | "unavailable";
    label: string;
    detail: string;
    liveText?: string;
    publishedAt?: string;
  };
  followSubCheck: {
    status:
      | "subscribed"
      | "not_subscribed"
      | "private_subscriptions"
      | "unavailable";
    label: string;
    detail: string;
  };
  links: {
    directCommentUrl?: string;
    profileUrl?: string;
    studioCommentsUrl?: string;
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const platform = String(body?.platform || "youtube").toLowerCase();
    const winnerUsername = String(body?.winnerUsername || "").trim();
    const winnerChannelId = body?.winnerChannelId
      ? String(body.winnerChannelId).trim()
      : undefined;
    const externalCommentId = body?.externalCommentId
      ? String(body.externalCommentId).trim()
      : undefined;
    const hostChannelId = body?.hostChannelId
      ? String(body.hostChannelId).trim()
      : undefined;
    const sourceUrl = body?.sourceUrl ? String(body.sourceUrl).trim() : undefined;

    const cleanHandle = winnerUsername.replace(/^@/, "");
    let directCommentUrl: string | undefined = body?.directCommentUrl
      ? String(body.directCommentUrl)
      : undefined;
    let profileUrl: string | undefined = body?.profileUrl
      ? String(body.profileUrl)
      : undefined;
    let studioCommentsUrl: string | undefined;

    if (platform === "youtube") {
      const videoId = sourceUrl ? extractYouTubeVideoId(sourceUrl) : null;
      if (videoId && externalCommentId && !directCommentUrl && !externalCommentId.startsWith("yt-s")) {
        directCommentUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(
          videoId
        )}&lc=${encodeURIComponent(externalCommentId)}`;
      } else if (videoId && !directCommentUrl) {
        directCommentUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(
          videoId
        )}`;
      }
      if (!profileUrl && winnerChannelId?.startsWith("UC")) {
        profileUrl = `https://www.youtube.com/channel/${encodeURIComponent(
          winnerChannelId
        )}`;
      } else if (!profileUrl && cleanHandle) {
        profileUrl = `https://www.youtube.com/@${encodeURIComponent(
          cleanHandle
        )}`;
      }
      if (videoId) {
        studioCommentsUrl = `https://studio.youtube.com/video/${encodeURIComponent(
          videoId
        )}/comments`;
      }
    } else if (platform === "instagram") {
      const shortcode = sourceUrl ? extractInstagramShortcode(sourceUrl) : null;
      if (!directCommentUrl) {
        directCommentUrl =
          sourceUrl ||
          (shortcode
            ? `https://www.instagram.com/p/${encodeURIComponent(shortcode)}/`
            : undefined);
      }
      if (!profileUrl && cleanHandle) {
        profileUrl = `https://www.instagram.com/${encodeURIComponent(
          cleanHandle
        )}/`;
      }
    } else if (platform === "facebook") {
      if (!directCommentUrl && sourceUrl) {
        directCommentUrl = sourceUrl;
      }
    } else if (platform === "tiktok" && cleanHandle && !profileUrl) {
      profileUrl = `https://www.tiktok.com/@${encodeURIComponent(cleanHandle)}`;
      if (!directCommentUrl && sourceUrl) directCommentUrl = sourceUrl;
    }

    // 1. Real live comment check
    let commentCheck: WinnerLiveVerificationResult["commentCheck"] = {
      status: "imported_snapshot",
      label: "Recorded in Draw Pool",
      detail: "Comment was verified from the giveaway snapshot pool.",
    };

    const ytKey = process.env.YOUTUBE_API_KEY;
    const isSyntheticId =
      !externalCommentId ||
      externalCommentId.startsWith("yt-s") ||
      externalCommentId.startsWith("csv-") ||
      externalCommentId.startsWith("ig-") ||
      externalCommentId.startsWith("man-") ||
      externalCommentId.startsWith("tt-") ||
      externalCommentId.startsWith("fb-");

    if (platform === "youtube" && ytKey && externalCommentId && !isSyntheticId) {
      const cRes = await fetch(
        `https://www.googleapis.com/youtube/v3/comments?part=snippet&id=${encodeURIComponent(
          externalCommentId
        )}&key=${encodeURIComponent(ytKey)}`,
        { cache: "no-store" }
      );
      if (cRes.ok) {
        const cJson = await cRes.json();
        const liveComment = cJson.items?.[0]?.snippet;
        if (liveComment) {
          commentCheck = {
            status: "verified_live",
            label: "Live Comment Verified",
            detail: "Confirmed live on YouTube Data API v3 right now.",
            liveText: liveComment.textDisplay,
            publishedAt: liveComment.publishedAt,
          };
        } else {
          commentCheck = {
            status: "deleted_or_missing",
            label: "Comment Missing / Deleted",
            detail:
              "YouTube no longer returned this comment ID. Consider promoting a Substitute.",
          };
        }
      }
    } else if (platform === "instagram" && externalCommentId && !isSyntheticId) {
      const cookieStore = await cookies();
      const igToken = cookieStore.get(IG_TOKEN_COOKIE)?.value;
      const igHost = cookieStore.get(IG_HOST_COOKIE)?.value;
      if (igToken) {
        const base =
          igHost === "instagram"
            ? "https://graph.instagram.com/v21.0"
            : "https://graph.facebook.com/v21.0";
        const igRes = await fetch(
          `${base}/${encodeURIComponent(
            externalCommentId
          )}?fields=id,text,username,timestamp&access_token=${encodeURIComponent(
            igToken
          )}`,
          { cache: "no-store" }
        );
        if (igRes.ok) {
          const igData = await igRes.json();
          commentCheck = {
            status: "verified_live",
            label: "Live Comment Verified",
            detail: "Confirmed live via Meta Instagram Graph API right now.",
            liveText: igData.text,
            publishedAt: igData.timestamp,
          };
        } else if (igRes.status === 404 || igRes.status === 400) {
          commentCheck = {
            status: "deleted_or_missing",
            label: "Comment Not Found",
            detail:
              "Comment ID could not be retrieved live from Instagram Graph API.",
          };
        }
      }
    }

    // 2. Real live Subscribe / Follow check
    let followSubCheck: WinnerLiveVerificationResult["followSubCheck"] = {
      status: "unavailable",
      label: "Manual Check Link Ready",
      detail:
        platform === "instagram" || platform === "facebook"
          ? "Meta APIs do not expose individual follower lists for privacy. Click 'Open Winner Profile' to confirm follow."
          : "Live subscription check unavailable for manual/CSV datasets.",
    };

    if (
      platform === "youtube" &&
      ytKey &&
      winnerChannelId?.startsWith("UC") &&
      hostChannelId?.startsWith("UC")
    ) {
      const subRes = await fetch(
        `https://www.googleapis.com/youtube/v3/subscriptions?part=snippet&channelId=${encodeURIComponent(
          winnerChannelId
        )}&forChannelId=${encodeURIComponent(
          hostChannelId
        )}&key=${encodeURIComponent(ytKey)}`,
        { cache: "no-store" }
      );

      if (subRes.ok) {
        const subJson = await subRes.json();
        if (Array.isArray(subJson.items) && subJson.items.length > 0) {
          followSubCheck = {
            status: "subscribed",
            label: "Subscribed (Verified)",
            detail:
              "Public YouTube subscription to host channel confirmed via YouTube Data API v3.",
          };
        } else {
          followSubCheck = {
            status: "not_subscribed",
            label: "Not Subscribed",
            detail:
              "Winner's YouTube subscriptions are public and do not include your channel.",
          };
        }
      } else {
        const errJson = await subRes.json().catch(() => null);
        const reason = errJson?.error?.errors?.[0]?.reason || "";
        if (subRes.status === 403 || reason === "subscriptionForbidden") {
          followSubCheck = {
            status: "private_subscriptions",
            label: "Subscriptions Private",
            detail:
              "YouTube hides private subscriptions by default (403 subscriptionForbidden). Use 'YouTube Studio Comments' or channel link to inspect.",
          };
        }
      }
    }

    const result: WinnerLiveVerificationResult = {
      platform,
      commentCheck,
      followSubCheck,
      links: {
        directCommentUrl,
        profileUrl,
        studioCommentsUrl,
      },
    };

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Winner live verification failed.",
      },
      { status: 500 }
    );
  }
}
