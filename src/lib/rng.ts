import { createHash, randomInt, randomUUID } from "node:crypto";
import type { GiveawayComment, GiveawayWinnerRecord } from "./types";

export interface DrawOptions {
  participants: GiveawayComment[];
  winnerCount: number;
  deduplicateUsers: boolean;
  requiredKeyword?: string;
  excludeUsernames?: string[];
  requireSubscriberOnly?: boolean;
}

export interface DrawExecutionResult {
  totalImported: number;
  eligibleParticipants: GiveawayComment[];
  duplicatesRemoved: number;
  snapshotSha256: string;
  rngAlgorithm: "node:crypto.randomInt";
  winners: GiveawayWinnerRecord[];
  drawnAt: string;
}

/**
 * Cryptographically secure server-side random winner selection.
 * Creates an auditable SHA-256 snapshot of the eligible pool before drawing.
 */
export function executeSecureDraw(options: DrawOptions): DrawExecutionResult {
  const {
    participants,
    winnerCount,
    deduplicateUsers,
    requiredKeyword,
    excludeUsernames = [],
    requireSubscriberOnly = false,
  } = options;

  const excludedSet = new Set(
    excludeUsernames.map((u) => u.trim().toLowerCase().replace(/^@/, ""))
  );
  const keyword = requiredKeyword?.trim().toLowerCase() || "";

  let filtered = participants.filter((p) => {
    const normUser = p.username.trim().toLowerCase().replace(/^@/, "");
    if (!normUser) return false;
    if (excludedSet.has(normUser)) return false;
    if (keyword && !p.commentText.toLowerCase().includes(keyword)) return false;
    if (requireSubscriberOnly && p.isSubscriber === false) return false;
    return true;
  });

  let duplicatesRemoved = 0;
  if (deduplicateUsers) {
    const seen = new Set<string>();
    const deduped: GiveawayComment[] = [];
    for (const item of filtered) {
      const key = item.username.trim().toLowerCase().replace(/^@/, "");
      if (seen.has(key)) {
        duplicatesRemoved += 1;
        continue;
      }
      seen.add(key);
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

  const actualCount = Math.min(Math.max(1, winnerCount), filtered.length);
  const pool = [...filtered];
  const winners: GiveawayWinnerRecord[] = [];

  for (let i = 0; i < actualCount; i++) {
    const idx = randomInt(0, pool.length);
    const chosen = pool.splice(idx, 1)[0];
    const code = `LA-${snapshotSha256.slice(0, 4).toUpperCase()}-${randomUUID()
      .slice(0, 6)
      .toUpperCase()}`;

    winners.push({
      id: randomUUID(),
      rank: i + 1,
      username: chosen.username,
      avatarUrl: chosen.avatarUrl,
      winningComment: chosen.commentText,
      certificateCode: code,
      claimed: false,
    });
  }

  return {
    totalImported: participants.length,
    eligibleParticipants: filtered,
    duplicatesRemoved,
    snapshotSha256,
    rngAlgorithm: "node:crypto.randomInt",
    winners,
    drawnAt: new Date().toISOString(),
  };
}
