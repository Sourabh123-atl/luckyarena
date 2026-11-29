import { randomUUID } from "node:crypto";
import type { BracketType, TournamentMatch } from "./types";

export function generateMatchesForBracket(
  tournamentId: string,
  participants: string[],
  bracketType: BracketType
): TournamentMatch[] {
  const clean = participants.map((p) => p.trim()).filter(Boolean);
  if (clean.length < 2) return [];

  const now = Date.now();

  if (bracketType === "round_robin" || bracketType === "league") {
    const list = [...clean];
    if (list.length % 2 !== 0) list.push("BYE");
    const n = list.length;
    const rounds = n - 1;
    const matches: TournamentMatch[] = [];
    let matchCounter = 1;

    for (let r = 0; r < rounds; r++) {
      for (let i = 0; i < n / 2; i++) {
        const a = list[i];
        const b = list[n - 1 - i];
        if (a !== "BYE" && b !== "BYE") {
          matches.push({
            id: randomUUID(),
            tournamentId,
            roundNumber: r + 1,
            matchNumber: matchCounter++,
            bracketSide: "group",
            participantA: a,
            participantB: b,
            scoreA: 0,
            scoreB: 0,
            scheduledAt: new Date(now + (r + 1) * 3600_000).toISOString(),
            status: "scheduled",
          });
        }
      }
      // Rotate everything except first element
      const last = list.pop()!;
      list.splice(1, 0, last);
    }
    return matches;
  }

  // Single or Double Elimination initial bracket seeding
  const nextPow2 = Math.pow(2, Math.ceil(Math.log2(clean.length)));
  const seeded = [...clean];
  while (seeded.length < nextPow2) seeded.push("BYE");

  const matches: TournamentMatch[] = [];
  let matchNo = 1;
  const totalRounds = Math.log2(nextPow2);

  // Round 1
  for (let i = 0; i < nextPow2; i += 2) {
    const a = seeded[i];
    const b = seeded[i + 1];
    const isBye = a === "BYE" || b === "BYE";
    matches.push({
      id: randomUUID(),
      tournamentId,
      roundNumber: 1,
      matchNumber: matchNo++,
      bracketSide: totalRounds === 1 ? "finals" : "winners",
      participantA: a,
      participantB: b,
      scoreA: isBye && a !== "BYE" ? 1 : 0,
      scoreB: isBye && b !== "BYE" ? 1 : 0,
      winner: isBye ? (a !== "BYE" ? a : b) : undefined,
      scheduledAt: new Date(now + 3600_000).toISOString(),
      status: isBye ? "verified" : "scheduled",
    });
  }

  // Subsequent rounds placeholders
  let matchesInRound = nextPow2 / 4;
  for (let r = 2; r <= totalRounds; r++) {
    for (let m = 0; m < matchesInRound; m++) {
      matches.push({
        id: randomUUID(),
        tournamentId,
        roundNumber: r,
        matchNumber: matchNo++,
        bracketSide: r === totalRounds ? "finals" : "winners",
        participantA: "TBD",
        participantB: "TBD",
        scoreA: 0,
        scoreB: 0,
        scheduledAt: new Date(now + r * 7200_000).toISOString(),
        status: "scheduled",
      });
    }
    matchesInRound = Math.max(1, matchesInRound / 2);
  }

  if (bracketType === "double_elimination" && nextPow2 >= 4) {
    matches.push({
      id: randomUUID(),
      tournamentId,
      roundNumber: 1,
      matchNumber: matchNo++,
      bracketSide: "losers",
      participantA: "Lower Bracket Seed A",
      participantB: "Lower Bracket Seed B",
      scoreA: 0,
      scoreB: 0,
      scheduledAt: new Date(now + 10800_000).toISOString(),
      status: "scheduled",
    });
  }

  return matches;
}
