export interface GuessCandidateInput {
  id?: string;
  username: string;
  guess?: number;
  rawText?: string;
  commentText?: string;
  commentedAt?: string;
  platformAccountId?: string;
}

export interface RankedGuessEntry {
  id: string;
  username: string;
  guess: number;
  rawText: string;
  commentedAt: string;
  platformAccountId?: string;
  distance: number;
}

export function extractNumberFromText(text: string): number | null {
  const match = text.match(/-?\d+/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? Math.floor(num) : null;
}

export function rankDiscordGuesses(options: {
  entries: GuessCandidateInput[];
  targetNumber: number;
  min: number;
  max: number;
  deduplicateUsers?: boolean;
  rule?: "exact_only" | "closest_wins";
}): {
  validGuesses: RankedGuessEntry[];
  rankedPool: RankedGuessEntry[];
} {
  const {
    entries,
    targetNumber,
    min,
    max,
    deduplicateUsers = true,
    rule = "closest_wins",
  } = options;

  const seenUsers = new Set<string>();
  const validGuesses: RankedGuessEntry[] = [];

  for (let i = 0; i < entries.length; i++) {
    const item = entries[i];
    const username = String(item?.username || "").trim();
    const rawText = String(
      item?.rawText ?? item?.commentText ?? item?.guess ?? ""
    ).trim();
    const parsedGuess =
      typeof item?.guess === "number" && Number.isFinite(item.guess)
        ? Math.floor(item.guess)
        : extractNumberFromText(rawText);

    if (!username || parsedGuess === null) continue;
    if (parsedGuess < min || parsedGuess > max) continue;

    const norm = username.toLowerCase().replace(/^@/, "");
    if (deduplicateUsers) {
      if (seenUsers.has(norm)) continue;
      seenUsers.add(norm);
    }

    validGuesses.push({
      id: String(item?.id || `guess-${i}`),
      username: username.startsWith("@") ? username : `@${username}`,
      guess: parsedGuess,
      rawText: rawText || String(parsedGuess),
      commentedAt: String(item?.commentedAt || new Date().toISOString()),
      platformAccountId: item?.platformAccountId
        ? String(item.platformAccountId)
        : undefined,
      distance: Math.abs(parsedGuess - targetNumber),
    });
  }

  const rankedPool =
    rule === "exact_only"
      ? validGuesses.filter((g) => g.distance === 0)
      : [...validGuesses].sort((a, b) => a.distance - b.distance);

  return { validGuesses, rankedPool };
}
