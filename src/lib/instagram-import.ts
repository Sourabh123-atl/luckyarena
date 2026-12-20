import type { GiveawayComment } from "./types";

const IG_UI_NOISE_RE =
  /^(reply|see translation|view replies?( \(\d+\))?|view all \d+ comments?|liked by .*|\d+\s+likes?|\d+[smhdwy]|just now|edited|verified|pinned|\•|·)$/i;

const IG_HANDLE_ONLY_RE = /^@?([a-zA-Z0-9._]{2,30})$/;

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function buildEntry(
  rawHandle: string,
  commentText: string,
  index: number,
  sourcePostUrl?: string,
  timestampIso = "2026-12-01T12:00:00.000Z"
): GiveawayComment {
  const cleanHandle = rawHandle.trim().replace(/^@+/, "");
  const cleanUrl = sourcePostUrl?.trim() || undefined;
  return {
    id: `ig-imp-${index}-${cleanHandle.toLowerCase()}`,
    username: `@${cleanHandle}`,
    profileUrl: `https://www.instagram.com/${encodeURIComponent(cleanHandle)}/`,
    directCommentUrl: cleanUrl,
    commentText: commentText.trim() || "Giveaway entry",
    commentedAt: timestampIso,
  };
}

/**
 * Parses CSV/TSV exports, `@user, comment` lists, OR raw copy-pasted
 * Instagram comment blocks so any organizer can run a fair giveaway.
 */
export function parseInstagramBulkImport(
  rawText: string,
  sourcePostUrl?: string
): GiveawayComment[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  // Check if input is CSV/tabular or single-line `@user comment`
  const looksCsv = lines.some((l) => l.includes(",") || l.includes("\t"));
  const results: GiveawayComment[] = [];

  if (looksCsv) {
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const cols = line.includes("\t")
        ? line.split("\t").map((c) => c.trim())
        : splitCsvLine(line);
      const first = (cols[0] || "").trim();
      const lowerFirst = first.toLowerCase().replace(/^@/, "");
      if (
        i === 0 &&
        ["username", "handle", "user", "author", "account"].includes(lowerFirst)
      ) {
        continue;
      }
      const handleMatch = first.match(IG_HANDLE_ONLY_RE);
      const handle = handleMatch
        ? handleMatch[1]
        : first.replace(/^@+/, "").split(/\s+/)[0] || `ig_user_${i + 1}`;
      const comment = cols.slice(1).join(", ").trim() || "Giveaway entry";
      results.push(buildEntry(handle, comment, results.length, sourcePostUrl));
    }
    return results;
  }

  // Detect single-line `@handle comment text` vs multi-line Instagram Web paste
  const allSingleLineAt = lines.every(
    (l) => l.startsWith("@") && l.includes(" ")
  );
  if (allSingleLineAt) {
    for (const line of lines) {
      const parts = line.split(/\s+/);
      const handle = (parts[0] || "").replace(/^@+/, "");
      const comment = parts.slice(1).join(" ").trim();
      if (handle) {
        results.push(
          buildEntry(handle, comment, results.length, sourcePostUrl)
        );
      }
    }
    return results;
  }

  // Multi-line raw Instagram Web copy-paste parser
  let pendingHandle: string | null = null;
  let pendingCommentParts: string[] = [];

  const flushPending = () => {
    if (!pendingHandle) return;
    results.push(
      buildEntry(
        pendingHandle,
        pendingCommentParts.join(" "),
        results.length,
        sourcePostUrl
      )
    );
    pendingHandle = null;
    pendingCommentParts = [];
  };

  for (const line of lines) {
    if (IG_UI_NOISE_RE.test(line)) {
      continue;
    }

    const handleCandidate = line.match(IG_HANDLE_ONLY_RE);
    const hasSpace = /\s/.test(line);

    // If line is a valid IG username token without spaces (e.g. `nova_coc` or `@nova_coc`)
    // and either we don't have a handle yet, or the current handle already accumulated a comment:
    if (
      handleCandidate &&
      !hasSpace &&
      !line.startsWith("#") &&
      (pendingHandle === null || pendingCommentParts.length > 0)
    ) {
      flushPending();
      pendingHandle = handleCandidate[1];
      continue;
    }

    if (pendingHandle === null) {
      // Single-line `@user comment` fallback mixed in
      const parts = line.split(/\s+/);
      if (parts.length > 1 && IG_HANDLE_ONLY_RE.test(parts[0])) {
        results.push(
          buildEntry(
            parts[0],
            parts.slice(1).join(" "),
            results.length,
            sourcePostUrl
          )
        );
      } else if (parts[0]) {
        results.push(
          buildEntry(`ig_user_${results.length + 1}`, line, results.length, sourcePostUrl)
        );
      }
      continue;
    }

    pendingCommentParts.push(line);
  }

  flushPending();
  return results;
}

/**
 * Pairs separate Username and Comment columns (two sections) line-by-line
 * into normalized `GiveawayComment` entries for 2-column CSV & giveaway draws.
 */
export function parseTwoSectionColumns(
  usernamesText: string,
  commentsText: string,
  sourcePostUrl?: string
): GiveawayComment[] {
  const userLines = usernamesText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const commentLines = commentsText
    .split(/\r?\n/)
    .map((l) => l.trim());

  const results: GiveawayComment[] = [];
  for (let i = 0; i < userLines.length; i += 1) {
    const rawHandle = userLines[i];
    if (
      i === 0 &&
      /^(user|username|handle|author|account)$/i.test(
        rawHandle.replace(/^@+/, "")
      )
    ) {
      continue;
    }
    const rawComment =
      commentLines[i] && !/^(comment|comments|text|message)$/i.test(commentLines[i])
        ? commentLines[i]
        : commentLines[i] || "Giveaway entry";
    results.push(buildEntry(rawHandle, rawComment, results.length, sourcePostUrl));
  }
  return results;
}
