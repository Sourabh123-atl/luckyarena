import { createHash, randomInt, randomUUID } from "node:crypto";
import type { GiveawayComment, GiveawayWinnerRecord } from "./types";

export interface DrawOptions {
  participants: GiveawayComment[];
  winnerCount: number;
  substitutesCount?: number;
  deduplicateUsers: boolean;
  requiredKeyword?: string;
  requiredMention?: string;
  minMentions?: number;
  minComments?: number;
  blockList?: string[];
  bonusUsers?: string[];
  prizesByRank?: string[];
  excludeUsernames?: string[];
  requireSubscriberOnly?: boolean;
  strictPublicSubscribersOnly?: boolean;
}

export interface DrawExecutionResult {
  totalImported: number;
  eligibleParticipants: GiveawayComment[];
  duplicatesRemoved: number;
  filteredByMentionsCount: number;
  filteredByBlockListCount: number;
  filteredByMinCommentsCount?: number;
  snapshotSha256: string;
  rngAlgorithm: "node:crypto.randomInt";
  winners: GiveawayWinnerRecord[];
  substitutes: GiveawayWinnerRecord[];
  drawnAt: string;
}

export function countMentionsInText(text: string): number {
  const matches = text.match(/(?:^|\s)@[a-zA-Z0-9._]{2,}/g);
  return matches ? matches.length : 0;
}

/**
 * Cryptographically secure server-side random winner selection.
 * Creates an auditable SHA-256 snapshot of the eligible pool before drawing,
 * supports backup substitutes, mention counts, block lists, and custom prizes.
 */
export function executeSecureDraw(options: DrawOptions): DrawExecutionResult {
  const {
    participants,
    winnerCount,
    substitutesCount = 0,
    deduplicateUsers,
    requiredKeyword,
    requiredMention,
    minMentions = 0,
    minComments = 1,
    blockList = [],
    bonusUsers = [],
    prizesByRank = [],
    excludeUsernames = [],
    requireSubscriberOnly = false,
    strictPublicSubscribersOnly = false,
  } = options;

  const excludedSet = new Set(
    excludeUsernames.map((u) => u.trim().toLowerCase().replace(/^@/, ""))
  );
  const blockSet = new Set(
    blockList.map((u) => u.trim().toLowerCase().replace(/^@/, "")).filter(Boolean)
  );
  const bonusSet = new Set(
    bonusUsers.map((u) => u.trim().toLowerCase().replace(/^@/, "")).filter(Boolean)
  );

  const keyword = requiredKeyword?.trim().toLowerCase() || "";
  const mentionTarget = requiredMention
    ? requiredMention.trim().toLowerCase().replace(/^@/, "")
    : "";

  let filteredByMentionsCount = 0;
  let filteredByBlockListCount = 0;

  let filtered = participants.filter((p) => {
    const normUser = p.username.trim().toLowerCase().replace(/^@/, "");
    if (!normUser) return false;
    if (excludedSet.has(normUser)) return false;
    if (blockSet.has(normUser)) {
      filteredByBlockListCount += 1;
      return false;
    }
    if (keyword && !p.commentText.toLowerCase().includes(keyword)) return false;
    if (
      mentionTarget &&
      !p.commentText.toLowerCase().includes(`@${mentionTarget}`)
    ) {
      filteredByMentionsCount += 1;
      return false;
    }
    if (minMentions > 0 && countMentionsInText(p.commentText) < minMentions) {
      filteredByMentionsCount += 1;
      return false;
    }
    if (requireSubscriberOnly) {
      if (p.isSubscriber === false) return false;
      if (strictPublicSubscribersOnly && p.isSubscriber !== true) return false;
    }
    return true;
  });

  let filteredByMinCommentsCount = 0;
  const safeMinComments = Math.max(1, Math.floor(minComments));
  if (safeMinComments > 1) {
    const commentCounts = new Map<string, number>();
    for (const item of filtered) {
      const key =
        item.platformAccountId ||
        item.authorChannelId ||
        item.username.trim().toLowerCase().replace(/^@/, "");
      commentCounts.set(key, (commentCounts.get(key) || 0) + 1);
    }
    const beforeCount = filtered.length;
    filtered = filtered.filter((item) => {
      const key =
        item.platformAccountId ||
        item.authorChannelId ||
        item.username.trim().toLowerCase().replace(/^@/, "");
      return (commentCounts.get(key) || 0) >= safeMinComments;
    });
    filteredByMinCommentsCount = beforeCount - filtered.length;
  }

  let duplicatesRemoved = 0;
  if (deduplicateUsers) {
    const seen = new Set<string>();
    const deduped: GiveawayComment[] = [];
    for (const item of filtered) {
      const userKey = item.username.trim().toLowerCase().replace(/^@/, "");
      const acctId = (item.platformAccountId || item.authorChannelId || "")
        .trim()
        .toLowerCase();
      if (seen.has(`u:${userKey}`) || (acctId && seen.has(`id:${acctId}`))) {
        duplicatesRemoved += 1;
        continue;
      }
      seen.add(`u:${userKey}`);
      if (acctId) seen.add(`id:${acctId}`);
      deduped.push(item);
    }
    filtered = deduped;
  }

  // Canonical snapshot before RNG draw so results are independently auditable
  const canonicalPool = filtered
    .map((p) => `${p.id}|${p.username}|${p.commentText}`)
    .sort()
    .join("\n");
  const snapshotSha256 = createHash("sha256")
    .update(canonicalPool)
    .digest("hex");

  // Build weighted draw pool (1 ticket normally, 2 tickets when organizer grants explicit bonus)
  const ticketPool: GiveawayComment[] = [];
  for (const p of filtered) {
    const key = p.username.trim().toLowerCase().replace(/^@/, "");
    ticketPool.push(p);
    if (bonusSet.has(key)) {
      ticketPool.push(p);
    }
  }

  const pickDistinctFromPool = (
    count: number,
    isSubstitute: boolean
  ): GiveawayWinnerRecord[] => {
    const picked: GiveawayWinnerRecord[] = [];
    for (let i = 0; i < count && ticketPool.length > 0; i++) {
      const idx = randomInt(0, ticketPool.length);
      const chosen = ticketPool[idx];
      const chosenKey = chosen.username.trim().toLowerCase().replace(/^@/, "");
      // Remove all tickets belonging to chosen winner so they cannot win twice in one draw
      for (let j = ticketPool.length - 1; j >= 0; j--) {
        const k = ticketPool[j].username.trim().toLowerCase().replace(/^@/, "");
        if (k === chosenKey) ticketPool.splice(j, 1);
      }

      const code = `LA-${snapshotSha256.slice(0, 4).toUpperCase()}-${randomUUID()
        .slice(0, 6)
        .toUpperCase()}`;

      picked.push({
        id: randomUUID(),
        rank: i + 1,
        username: chosen.username,
        platformAccountId: chosen.platformAccountId || chosen.authorChannelId,
        externalCommentId: chosen.externalCommentId || chosen.id,
        directCommentUrl: chosen.directCommentUrl,
        profileUrl: chosen.profileUrl,
        avatarUrl: chosen.avatarUrl,
        winningComment: chosen.commentText,
        prizeTitle: !isSubstitute ? prizesByRank[i] || undefined : undefined,
        isSubstitute,
        certificateCode: code,
        claimed: false,
      });
    }
    return picked;
  };

  const mainCount = Math.min(Math.max(1, winnerCount), filtered.length);
  const winners = pickDistinctFromPool(mainCount, false);
  const subCount = Math.min(
    Math.max(0, substitutesCount),
    Math.max(0, filtered.length - winners.length)
  );
  const substitutes =
    subCount > 0 ? pickDistinctFromPool(subCount, true) : [];

  return {
    totalImported: participants.length,
    eligibleParticipants: filtered,
    duplicatesRemoved,
    filteredByMentionsCount,
    filteredByBlockListCount,
    filteredByMinCommentsCount,
    snapshotSha256,
    rngAlgorithm: "node:crypto.randomInt",
    winners,
    substitutes,
    drawnAt: new Date().toISOString(),
  };
}

/**
 * Downsamples large participant lists to at most `maxSlices` wheel wedges while
 * guaranteeing every drawn winner remains present on a wedge (never falling back to slice 0).
 */
export function buildWheelDisplaySlices(
  items: string[],
  maxSlices = 40,
  guaranteedWinners: string[] = []
): string[] {
  if (items.length <= maxSlices) return items;
  const out: string[] = [];
  const step = items.length / maxSlices;
  for (let i = 0; i < maxSlices; i++) {
    out.push(items[Math.floor(i * step)]);
  }

  const presentLower = new Set(out.map((s) => s.trim().toLowerCase()));
  const guaranteedLower = new Set(
    guaranteedWinners.map((w) => w.trim().toLowerCase()).filter(Boolean)
  );
  let insertCursor = Math.max(1, Math.floor(out.length / 3));
  for (const winnerName of guaranteedWinners) {
    const clean = winnerName.trim();
    if (!clean) continue;
    const norm = clean.toLowerCase();
    if (presentLower.has(norm)) continue;
    let attempts = 0;
    while (
      attempts < out.length &&
      guaranteedLower.has(out[insertCursor % out.length].trim().toLowerCase())
    ) {
      insertCursor += 1;
      attempts += 1;
    }
    const targetPos = insertCursor % out.length;
    out[targetPos] = clean;
    presentLower.add(norm);
    insertCursor += 7;
  }

  return out;
}
