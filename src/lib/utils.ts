import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function normalizeUrlWithScheme(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  try {
    const url = new URL(normalizeUrlWithScheme(trimmed));
    const host = url.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com"
    ) {
      const v = url.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split("/").filter(Boolean);
      if (
        (parts[0] === "shorts" || parts[0] === "live" || parts[0] === "embed") &&
        parts[1] &&
        /^[a-zA-Z0-9_-]{11}$/.test(parts[1])
      ) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function extractInstagramShortcode(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{5,32}$/.test(trimmed) && !trimmed.includes(".")) {
    return trimmed;
  }
  try {
    const url = new URL(normalizeUrlWithScheme(trimmed));
    const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
    if (host === "instagram.com" || host === "instagr.am") {
      const parts = url.pathname.split("/").filter(Boolean);
      const markerIdx = parts.findIndex((seg) =>
        ["p", "reel", "reels", "tv", "share"].includes(seg)
      );
      if (markerIdx !== -1) {
        // Handle `/share/p/CODE`, `/share/reel/CODE`, or `/share/CODE`
        const nextSeg = parts[markerIdx + 1];
        const candidate =
          parts[markerIdx] === "share" &&
          nextSeg &&
          ["p", "reel", "reels", "tv"].includes(nextSeg) &&
          parts[markerIdx + 2]
            ? parts[markerIdx + 2]
            : nextSeg;
        if (candidate) {
          return /^[a-zA-Z0-9_-]{5,32}$/.test(candidate) ? candidate : null;
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function extractFacebookPostId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^\d+_\d+$/.test(trimmed) || /^\d{6,}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(normalizeUrlWithScheme(trimmed));
    const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
    if (host === "facebook.com" || host === "fb.watch") {
      const storyFbid = url.searchParams.get("story_fbid");
      const pageId = url.searchParams.get("id");
      const fbid = url.searchParams.get("fbid");
      if (storyFbid && pageId) return `${pageId}_${storyFbid}`;
      if (storyFbid) return storyFbid;
      if (fbid) return fbid;
      const parts = url.pathname.split("/").filter(Boolean);
      const markerIdx = parts.findIndex((seg) =>
        ["posts", "videos", "photos"].includes(seg)
      );
      if (markerIdx !== -1 && parts[markerIdx + 1]) {
        return parts[markerIdx + 1];
      }
      if (parts.length === 1 && /^[a-zA-Z0-9._-]{4,}$/.test(parts[0])) {
        return parts[0];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function normalizeCocTag(tag: string): string {
  const cleaned = tag.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return cleaned ? `#${cleaned}` : "";
}

export const DEFAULT_EXTERNAL_IG_PICKER_URL =
  "https://lucky-arena-4--5774jxrq.preview.emergentagent.com/giveaways/instagram";

/**
 * Validates that an external embed/link URL uses HTTPS with a non-opaque origin.
 */
export function resolveSafeExternalUrl(
  candidate: string | undefined | null,
  fallbackUrl: string
): string {
  const check = (value: string | undefined | null): string | null => {
    const trimmed = String(value || "").trim();
    if (!trimmed) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:" || parsed.origin === "null") {
        return null;
      }
      return parsed.toString();
    } catch {
      return null;
    }
  };

  return check(candidate) || check(fallbackUrl) || DEFAULT_EXTERNAL_IG_PICKER_URL;
}
