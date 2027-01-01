import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { runProtectedDraw } from "@/lib/security/winner-protection";
import { readStore, writeStore } from "@/lib/store";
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

    const session = await getSessionFromCookies();
    const store = await readStore();
    const hostUser = session?.userId
      ? store.users.find((u) => u.id === session.userId)
      : undefined;

    const output = await runProtectedDraw(store, {
      giveawayId: body?.giveawayId ? String(body.giveawayId) : undefined,
      giveawayTitle: String(
        body?.giveawayTitle || "LuckyArena Verified Giveaway"
      ).trim(),
      prizeTitle: String(body?.prizeTitle || "Creator Prize Drop").trim(),
      platform: (body?.platform || "youtube") as GiveawayPlatform,
      sourceUrl: body?.sourceUrl ? String(body.sourceUrl) : undefined,
      hostChannelId: body?.hostChannelId
        ? String(body.hostChannelId)
        : undefined,
      thumbnailUrl: body?.thumbnailUrl ? String(body.thumbnailUrl) : undefined,
      hostAvatarUrl: body?.hostAvatarUrl ? String(body.hostAvatarUrl) : undefined,
      hostUsername: String(
        body?.hostUsername ||
        (hostUser ? `@${hostUser.username}` : "@AureliusGaming")
      ).trim(),
      participants,
      winnerCount: Math.min(Math.max(1, Number(body?.winnerCount || 1)), 50),
      substitutesCount: Math.min(
        Math.max(0, Number(body?.substitutesCount || 0)),
        15
      ),
      deduplicateUsers: body?.deduplicateUsers !== false,
      requiredKeyword: String(body?.requiredKeyword || "").trim(),
      requiredMention: String(body?.requiredMention || "").trim(),
      minMentions: Math.min(Math.max(0, Number(body?.minMentions || 0)), 10),
      minComments: Math.min(Math.max(1, Number(body?.minComments || 1)), 20),
      blockList: Array.isArray(body?.blockList)
        ? body.blockList.map((b: unknown) => String(b))
        : [],
      bonusUsers: Array.isArray(body?.bonusUsers)
        ? body.bonusUsers.map((b: unknown) => String(b))
        : [],
      prizesByRank: Array.isArray(body?.prizesByRank)
        ? body.prizesByRank.map((p: unknown) => String(p))
        : [],
      excludePreviousWinners: Boolean(body?.excludePreviousWinners),
      requireSubscriberOnly: Boolean(body?.requireSubscriberOnly),
      strictPublicSubscribersOnly: Boolean(body?.strictPublicSubscribersOnly),
      dataSource: (body?.dataSource || "manual_entry") as
        | "official_api"
        | "csv_import"
        | "manual_entry"
        | "sample_dataset",
      rules: body?.rules,
    });

    await writeStore(store);

    return NextResponse.json({
      draw: output.draw,
      eligibleCount: output.draw.eligibleCount,
      duplicatesRemoved: output.draw.duplicatesRemoved,
      heldSkippedCount: output.heldSkippedCount,
      duplicateSocialBlocked: output.duplicateSocialBlocked,
      snapshotId: output.snapshot.id,
      winnerVerifications: output.winnerVerifications,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to execute random draw.";
    const status = message.includes("No eligible participants") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
