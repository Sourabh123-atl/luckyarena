import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { executeSecureDraw } from "@/lib/rng";
import { appendAuditLog, readStore, writeStore } from "@/lib/store";
import type { GiveawayComment, GiveawayPlatform } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const participants = Array.isArray(body?.participants)
      ? (body.participants as GiveawayComment[])
      : [];

    if (participants.length === 0) {
      return NextResponse.json(
        { error: "At least one participant comment is required before drawing." },
        { status: 400 }
      );
    }

    const giveawayTitle = String(
      body?.giveawayTitle || "LuckyArena Verified Giveaway"
    ).trim();
    const prizeTitle = String(body?.prizeTitle || "Creator Prize Drop").trim();
    const platform = (body?.platform || "youtube") as GiveawayPlatform;
    const winnerCount = Math.min(Math.max(1, Number(body?.winnerCount || 1)), 50);
    const deduplicateUsers = body?.deduplicateUsers !== false;
    const requiredKeyword = String(body?.requiredKeyword || "").trim();
    const excludePreviousWinners = Boolean(body?.excludePreviousWinners);
    const requireSubscriberOnly = Boolean(body?.requireSubscriberOnly);
    const hostUsername = String(body?.hostUsername || "@AureliusGaming").trim();
    const dataSource = (body?.dataSource || "manual_entry") as
      | "official_api"
      | "csv_import"
      | "manual_entry"
      | "sample_dataset";

    const store = await readStore();
    const previousWinnerNames = excludePreviousWinners
      ? store.giveawayDraws.flatMap((d) => d.winners.map((w) => w.username))
      : [];

    const result = executeSecureDraw({
      participants,
      winnerCount,
      deduplicateUsers,
      requiredKeyword,
      excludeUsernames: previousWinnerNames,
      requireSubscriberOnly,
    });

    if (result.eligibleParticipants.length === 0 || result.winners.length === 0) {
      return NextResponse.json(
        {
          error:
            "No eligible participants matched your current filters. Adjust keyword or exclusion filters and try again.",
        },
        { status: 400 }
      );
    }

    const drawId = `draw-${randomUUID().slice(0, 10)}`;
    const drawRecord = {
      id: drawId,
      giveawayId: `gw-${randomUUID().slice(0, 8)}`,
      giveawayTitle,
      platform,
      sourceUrl: body?.sourceUrl ? String(body.sourceUrl) : undefined,
      prizeTitle,
      hostUsername,
      totalImported: result.totalImported,
      eligibleCount: result.eligibleParticipants.length,
      duplicatesRemoved: result.duplicatesRemoved,
      keywordFilter: requiredKeyword || undefined,
      excludedPreviousWinners: excludePreviousWinners,
      snapshotSha256: result.snapshotSha256,
      rngAlgorithm: result.rngAlgorithm,
      winners: result.winners,
      drawnAt: result.drawnAt,
      dataSource,
    };

    store.giveawayDraws.unshift(drawRecord);
    await appendAuditLog(store, {
      actor: hostUsername,
      action: "GIVEAWAY_DRAW_EXECUTED",
      entityType: "giveaway",
      entityId: drawId,
      summary: `Selected ${result.winners.length} winner(s) from ${result.eligibleParticipants.length} eligible participants (${platform}).`,
    });
    await writeStore(store);

    return NextResponse.json({
      draw: drawRecord,
      eligibleCount: result.eligibleParticipants.length,
      duplicatesRemoved: result.duplicatesRemoved,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to execute random draw." },
      { status: 500 }
    );
  }
}
