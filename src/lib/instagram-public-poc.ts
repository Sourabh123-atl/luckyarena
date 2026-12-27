import { extractInstagramShortcode } from "./utils";

export type PublicRetrievalStatus =
  | "invalid_url"
  | "blocked_unauthenticated"
  | "private_or_not_found"
  | "zero_comments_accessible"
  | "partial_unavailable";

export interface PublicInstagramNormalization {
  valid: boolean;
  normalizedUrl: string | null;
  shortcode: string | null;
  kind: "p" | "reel" | "tv" | "share" | null;
  error?: string;
}

export interface InstagramRetrievalAudit {
  providerName: "instagram_unauthenticated_public_poc";
  providerStatus: "unavailable";
  normalizedUrl: string | null;
  shortcode: string | null;
  retrievalStatus: PublicRetrievalStatus;
  fetchedCount: number;
  displayedCommentCount: number | null;
  isPartial: boolean;
  paginationStatus: "unavailable";
  failureReason: string;
  checkedAt: string;
}

/**
 * Validates & normalizes Instagram Post/Reel URLs while blocking non-Instagram hosts (SSRF protection).
 */
export function normalizeInstagramPublicUrl(
  rawInput: string
): PublicInstagramNormalization {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: null,
      shortcode: null,
      kind: null,
      error: "Instagram Post or Reel URL is required.",
    };
  }

  let parsed: URL;
  try {
    const withScheme = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    parsed = new URL(withScheme);
  } catch {
    return {
      valid: false,
      normalizedUrl: null,
      shortcode: null,
      kind: null,
      error: "Malformed URL.",
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  if (host !== "instagram.com" && host !== "instagr.am") {
    return {
      valid: false,
      normalizedUrl: null,
      shortcode: null,
      kind: null,
      error: "Only official instagram.com or instagr.am URLs are permitted.",
    };
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  const markerIdx = segments.findIndex((s) =>
    ["p", "reel", "reels", "tv", "share"].includes(s)
  );
  const shortcode = extractInstagramShortcode(trimmed);
  if (markerIdx === -1 || !shortcode) {
    return {
      valid: false,
      normalizedUrl: null,
      shortcode: null,
      kind: null,
      error:
        "URL must point to an Instagram post (/p/...), reel (/reel/...), or share link (/share/...).",
    };
  }

  const rawMarker = segments[markerIdx];
  const kind: "p" | "reel" | "tv" | "share" =
    rawMarker === "reels"
      ? "reel"
      : (rawMarker as "p" | "reel" | "tv" | "share");

  return {
    valid: true,
    normalizedUrl: `https://www.instagram.com/${kind}/${encodeURIComponent(
      shortcode
    )}/`,
    shortcode,
    kind,
  };
}

/**
 * Evaluates zero-cost unauthenticated Instagram public-comment retrieval honestly:
 * - Uses no cookies, no OAuth, no private endpoints, and no access-control bypass.
 * - Marks the unauthenticated comment-list provider as `unavailable` when Meta withholds comment arrays.
 */
export function buildUnauthenticatedRetrievalAudit(
  rawUrl: string,
  observedContext?: {
    httpStatus?: number;
    displayedCommentCount?: number | null;
    loginWallDetected?: boolean;
  }
): InstagramRetrievalAudit {
  const checkedAt = new Date().toISOString();
  const norm = normalizeInstagramPublicUrl(rawUrl);

  if (!norm.valid) {
    return {
      providerName: "instagram_unauthenticated_public_poc",
      providerStatus: "unavailable",
      normalizedUrl: null,
      shortcode: null,
      retrievalStatus: "invalid_url",
      fetchedCount: 0,
      displayedCommentCount: null,
      isPartial: false,
      paginationStatus: "unavailable",
      failureReason: norm.error || "Invalid Instagram Post or Reel URL.",
      checkedAt,
    };
  }

  const httpStatus = observedContext?.httpStatus;
  const displayedCount =
    typeof observedContext?.displayedCommentCount === "number"
      ? observedContext.displayedCommentCount
      : null;

  let retrievalStatus: PublicRetrievalStatus = "blocked_unauthenticated";
  if (httpStatus === 404 || httpStatus === 410) {
    retrievalStatus = "private_or_not_found";
  } else if (displayedCount === 0) {
    retrievalStatus = "zero_comments_accessible";
  } else if (displayedCount !== null && displayedCount > 0) {
    retrievalStatus = "partial_unavailable";
  }

  const failureReason =
    retrievalStatus === "private_or_not_found"
      ? "Post is private, deleted, or returned HTTP 404 without authentication."
      : retrievalStatus === "zero_comments_accessible"
      ? "Zero public comments are available on this URL."
      : displayedCount !== null && displayedCount > 0
      ? `Instagram displays ${displayedCount} total comments in public summary metadata, but blocks unauthenticated comment-list retrieval (${
          observedContext?.loginWallDetected ? "login wall / " : ""
        }no permitted unauthenticated API). Returning 0 comments honestly instead of partial/scraped data.`
      : "Instagram does not provide a zero-cost, unauthenticated public API for comment lists (anonymous requests meet login walls / 401-429 restrictions). Connect via official Meta OAuth or use Copy-Paste / CSV Import.";

  return {
    providerName: "instagram_unauthenticated_public_poc",
    providerStatus: "unavailable",
    normalizedUrl: norm.normalizedUrl,
    shortcode: norm.shortcode,
    retrievalStatus,
    fetchedCount: 0,
    displayedCommentCount: displayedCount,
    isPartial: displayedCount !== null && displayedCount > 0,
    paginationStatus: "unavailable",
    failureReason,
    checkedAt,
  };
}
