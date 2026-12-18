import { NextResponse } from "next/server";
import { createHash, createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { getSessionFromCookies } from "@/lib/auth";
import { rankDiscordGuesses } from "@/lib/discord-guess";
import { appendAuditLog, readStore, writeStore } from "@/lib/store";
import type { GiveawayDrawLog, GiveawayWinnerRecord } from "@/lib/types";

function getSecretSigningKey(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "luckyarena-discord-guess-secret-v1"
  );
}

function sealSecretNumber(target: number, min: number, max: number): {
  sealedToken: string;
  commitmentSha256: string;
} {
  const nonce = randomUUID().slice(0, 12);
  const payload = Buffer.from(
    JSON.stringify({ target, min, max, nonce })
  ).toString("base64url");
  const sig = createHmac("sha256", getSecretSigningKey())
    .update(payload)
    .digest("base64url");
  const commitmentSha256 = createHash("sha256")
    .update(`${target}|${min}|${max}|${nonce}`)
    .digest("hex");
  return {
    sealedToken: `${payload}.${sig}`,
    commitmentSha256,
  };
}

function unsealSecretNumber(token: string): {
  target: number;
  min: number;
  max: number;
  nonce: string;
} | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", getSecretSigningKey())
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = String(body?.action || "solve_guess");

    if (action === "seal_secret") {
      const min = Math.floor(Number(body?.min ?? 1));
      const max = Math.floor(Number(body?.max ?? 100));
      if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
        return NextResponse.json(
          { error: "Maximum number must be greater than minimum number." },
          { status: 400 }
        );
      }
      if (max - min > 1_000_000) {
        return NextResponse.json(
          { error: "Range cannot exceed 1,000,000." },
          { status: 400 }
        );
      }
      const target = randomInt(min, max + 1);
      const sealed = sealSecretNumber(target, min, max);
      return NextResponse.json({
        ok: true,
        min,
        max,
        sealedToken: sealed.sealedToken,
        commitmentSha256: sealed.commitmentSha256,
        algorithm: "node:crypto.randomInt",
      });
    }

    // Solve Guess the Number round & log verifiable GiveawayDrawLog
    const min = Math.floor(Number(body?.min ?? 1));
    const max = Math.floor(Number(body?.max ?? 100));
    const rule =
      body?.rule === "exact_only" ? "exact_only" : "closest_wins";
    const winnerCount = Math.min(Math.max(1, Number(body?.winnerCount || 1)), 25);

    let targetNumber: number | null = null;
    let commitmentHash = "";

    if (body?.sealedToken) {
      const unsealed = unsealSecretNumber(String(body.sealedToken));
      if (!unsealed) {
        return NextResponse.json(
          { error: "Invalid sealed number token." },
          { status: 400 }
        );
      }
      targetNumber = unsealed.target;
      commitmentHash = createHash("sha256")
        .update(
          `${unsealed.target}|${unsealed.min}|${unsealed.max}|${unsealed.nonce}`
        )
        .digest("hex");
    } else if (
      body?.manualTarget !== undefined &&
      body?.manualTarget !== null &&
      String(body.manualTarget).trim() !== ""
    ) {
      targetNumber = Math.floor(Number(body.manualTarget));
      commitmentHash = createHash("sha256")
        .update(`manual|${targetNumber}|${min}|${max}`)
        .digest("hex");
    } else {
      if (max <= min) {
        return NextResponse.json(
          { error: "Maximum must be greater than minimum." },
          { status: 400 }
        );
      }
      targetNumber = randomInt(min, max + 1);
      commitmentHash = createHash("sha256")
        .update(`instant|${targetNumber}|${min}|${max}|${randomUUID()}`)
        .digest("hex");
    }

    const rawEntries = Array.isArray(body?.entries) ? body.entries : [];
    const { validGuesses, rankedPool: pool } = rankDiscordGuesses({
      entries: rawEntries,
      targetNumber,
      min,
      max,
      deduplicateUsers: body?.deduplicateUsers !== false,
      rule,
    });

    if (validGuesses.length === 0) {
      return NextResponse.json(
        {
          error: `No valid numeric guesses found between ${min} and ${max}.`,
        },
        { status: 400 }
      );
    }

    if (pool.length === 0) {
      return NextResponse.json(
        {
          targetNumber,
          commitmentHash,
          error: `No participant guessed the exact secret number (${targetNumber}). Switch to "Closest Number Wins" or run another round.`,
        },
        { status: 400 }
      );
    }

    const selected = pool.slice(0, winnerCount);
    const drawnAt = new Date().toISOString();
    const giveawayTitle = String(
      body?.giveawayTitle || `Discord Guess the Number (${min}–${max})`
    ).trim();
    const prizeTitle = String(body?.prizeTitle || "Discord Nitro / Server Prize").trim();

    const winners: GiveawayWinnerRecord[] = selected.map((entry, idx) => ({
      id: `win-${randomUUID().slice(0, 8)}`,
      rank: idx + 1,
      username: entry.username,
      platformAccountId: entry.platformAccountId,
      winningComment: `Guessed ${entry.guess} (Target: ${targetNumber}, Diff: ${entry.distance})`,
      prizeTitle,
      certificateCode: `LA-${randomUUID().slice(0, 8).toUpperCase()}`,
      claimed: false,
    }));

    const store = await readStore();
    const session = await getSessionFromCookies();
    const hostUser = session?.userId
      ? store.users.find((u) => u.id === session.userId)
      : undefined;

    const canonicalPool = validGuesses
      .map((g) => `${g.username}|${g.guess}|${g.distance}`)
      .sort()
      .join("\n");
    const snapshotSha256 = createHash("sha256")
      .update(`${canonicalPool}|target:${targetNumber}|${commitmentHash}`)
      .digest("hex");

    const draw: GiveawayDrawLog = {
      id: `draw-${randomUUID().slice(0, 8)}`,
      giveawayId: `gw-dc-${randomUUID().slice(0, 8)}`,
      giveawayTitle,
      platform: "discord",
      prizeTitle,
      hostUsername: String(
        body?.hostUsername || (hostUser ? `@${hostUser.username}` : "@DiscordHost")
      ),
      totalImported: rawEntries.length,
      eligibleCount: validGuesses.length,
      duplicatesRemoved: Math.max(0, rawEntries.length - validGuesses.length),
      excludedPreviousWinners: false,
      snapshotSha256,
      rngAlgorithm: "node:crypto.randomInt",
      dataSource: body?.dataSource === "official_api" ? "official_api" : "manual_entry",
      winners,
      drawnAt,
    };

    store.giveawayDraws.unshift(draw);
    await appendAuditLog(store, {
      actor: draw.hostUsername,
      action: "DISCORD_GUESS_DRAW",
      entityType: "giveaway_draw",
      entityId: draw.id,
      summary: `Discord Guess-the-Number target=${targetNumber}, winner=${winners
        .map((w) => w.username)
        .join(", ")}.`,
    });
    await writeStore(store);

    return NextResponse.json({
      targetNumber,
      commitmentHash,
      rankedEntries: pool.slice(0, 25),
      draw,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Discord Guess-the-Number draw failed.",
      },
      { status: 500 }
    );
  }
}
