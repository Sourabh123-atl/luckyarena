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

export interface PublicInstagramCommentItem {
  commentId: string;
  username: string;
  commentText: string;
  commentedAt: string | null;
}

export interface PublicInstagramProbeResult {
  ok: boolean;
  retrieved: boolean;
  httpStatus: number | null;
  fetchedCount: number;
  comments: PublicInstagramCommentItem[];
  retrievalStatus: PublicRetrievalStatus;
  error: string | null;
  audit: InstagramRetrievalAudit;
}

/**
 * Extracts publicly declared total comment count from HTML OpenGraph summary metadata
 * (e.g. "115 likes, 133 comments - username..."). Does not read or scrape private endpoints.
 */
export function parseOpenGraphCommentCount(html: string): number | null {
  const ogMatch =
    html.match(/property=["']og:description["'][^>]*content=["']([^"']*)["']/i) ||
    html.match(/content=["']([^"']*)["'][^>]*property=["']og:description["']/i) ||
    html.match(/name=["']description["'][^>]*content=["']([^"']*)["']/i);
  if (!ogMatch?.[1]) return null;
  const countMatch = ogMatch[1].match(/([\d,]+)\s+comments?\b/i);
  if (!countMatch?.[1]) return null;
  const parsed = Number(countMatch[1].replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Standalone Proof-of-Concept: checks whether real comments from a public Instagram Post/Reel URL
 * are accessible over an unauthenticated public HTTP GET (no login, no cookies, no private endpoints).
 */
export async function probeUnauthenticatedInstagramPost(
  rawUrl: string,
  fetchImpl: typeof fetch = fetch
): Promise<PublicInstagramProbeResult> {
  const norm = normalizeInstagramPublicUrl(rawUrl);
  if (!norm.valid || !norm.normalizedUrl) {
    const audit = buildUnauthenticatedRetrievalAudit(rawUrl);
    return {
      ok: false,
      retrieved: false,
      httpStatus: null,
      fetchedCount: 0,
      comments: [],
      retrievalStatus: audit.retrievalStatus,
      error: audit.failureReason,
      audit,
    };
  }

  let res: Response;
  try {
    res = await fetchImpl(norm.normalizedUrl, {
      method: "GET",
      redirect: "manual",
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(6000),
    });
  } catch (err) {
    const msg =
      err instanceof Error
        ? `Network error checking Instagram URL: ${err.message}`
        : "Network error checking Instagram URL.";
    const audit = buildUnauthenticatedRetrievalAudit(rawUrl, {
      loginWallDetected: false,
    });
    return {
      ok: false,
      retrieved: false,
      httpStatus: null,
      fetchedCount: 0,
      comments: [],
      retrievalStatus: "blocked_unauthenticated",
      error: msg,
      audit: { ...audit, failureReason: msg },
    };
  }

  const locationHeader = res.headers.get("location") || "";
  if (
    res.status >= 300 &&
    res.status < 400 &&
    locationHeader.includes("accounts/login")
  ) {
    const msg = `Instagram redirected anonymous request (HTTP ${res.status}) to ${locationHeader} (login required).`;
    const audit = buildUnauthenticatedRetrievalAudit(rawUrl, {
      httpStatus: res.status,
      loginWallDetected: true,
    });
    return {
      ok: false,
      retrieved: false,
      httpStatus: res.status,
      fetchedCount: 0,
      comments: [],
      retrievalStatus: "blocked_unauthenticated",
      error: msg,
      audit: { ...audit, failureReason: msg },
    };
  }

  if (res.status === 401 || res.status === 403 || res.status === 429) {
    const msg = `Instagram blocked unauthenticated access with HTTP ${res.status} (${res.status === 429 ? "rate limited" : "authentication required"}).`;
    const audit = buildUnauthenticatedRetrievalAudit(rawUrl, {
      httpStatus: res.status,
      loginWallDetected: true,
    });
    return {
      ok: false,
      retrieved: false,
      httpStatus: res.status,
      fetchedCount: 0,
      comments: [],
      retrievalStatus: "blocked_unauthenticated",
      error: msg,
      audit: { ...audit, failureReason: msg },
    };
  }

  if (res.status === 404 || res.status === 410) {
    const audit = buildUnauthenticatedRetrievalAudit(rawUrl, {
      httpStatus: res.status,
    });
    return {
      ok: false,
      retrieved: false,
      httpStatus: res.status,
      fetchedCount: 0,
      comments: [],
      retrievalStatus: audit.retrievalStatus,
      error: audit.failureReason,
      audit,
    };
  }

  const html = await res.text().catch(() => "");
  const displayedCommentCount = parseOpenGraphCommentCount(html);
  const loginWallDetected = html.includes("accounts/login");

  const audit = buildUnauthenticatedRetrievalAudit(rawUrl, {
    httpStatus: res.status,
    displayedCommentCount,
    loginWallDetected,
  });

  return {
    ok: false,
    retrieved: false,
    httpStatus: res.status,
    fetchedCount: 0,
    comments: [],
    retrievalStatus: audit.retrievalStatus,
    error: audit.failureReason,
    audit,
  };
}
