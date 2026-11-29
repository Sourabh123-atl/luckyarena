import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { generateMatchesForBracket } from "@/lib/brackets";
import { appendAuditLog, readStore, writeStore } from "@/lib/store";
import { slugify } from "@/lib/utils";
import type { BracketType, Tournament, TournamentFormat } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const game = searchParams.get("game");
  const status = searchParams.get("status");
  const store = await readStore();

  let list = store.tournaments;
  if (game && game !== "all") {
    list = list.filter((t) => t.gameSlug === game);
  }
  if (status && status !== "all") {
    list = list.filter((t) => t.status === status);
  }
  return NextResponse.json({ tournaments: list });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const title = String(body?.title || "").trim();
    const gameName = String(body?.gameName || "BGMI").trim();
    const gameSlug = String(body?.gameSlug || slugify(gameName)).trim();

    if (!title) {
      return NextResponse.json(
        { error: "Tournament title is required." },
        { status: 400 }
      );
    }

    const id = `tour-${randomUUID().slice(0, 8)}`;
    const format = (body?.format || "squad") as TournamentFormat;
    const bracketType = (body?.bracketType || "single_elimination") as BracketType;
    const participants: string[] = Array.isArray(body?.initialParticipants)
      ? body.initialParticipants.map((p: string) => String(p).trim()).filter(Boolean)
      : [];

    const matches =
      participants.length >= 2
        ? generateMatchesForBracket(id, participants, bracketType)
        : [];

    const newTournament: Tournament = {
      id,
      slug: `${slugify(title)}-${id.slice(-4)}`,
      title,
      gameSlug,
      gameName,
      description: String(body?.description || "").trim(),
      format,
      bracketType,
      visibility: body?.visibility === "private" ? "private" : "public",
      maxParticipants: Math.min(Math.max(2, Number(body?.maxParticipants || 16)), 256),
      registeredParticipants: participants,
      registrationDeadline:
        body?.registrationDeadline || new Date(Date.now() + 5 * 86400_000).toISOString(),
      startsAt: body?.startsAt || new Date(Date.now() + 7 * 86400_000).toISOString(),
      prizeInfo: String(body?.prizeInfo || "Sponsor-Funded Trophy & Merch").trim(),
      rulesText: String(
        body?.rulesText || "Standard competitive ruleset. Fair play & screenshot proof required."
      ).trim(),
      isFreeEntry: true,
      organizerName: String(body?.organizerName || "Aurelius Vale").trim(),
      status: participants.length >= 2 ? "live" : "registration_open",
      isApproved: true,
      matches,
      standings: participants.map((name, idx) => ({
        rank: idx + 1,
        participantName: name,
        played: 0,
        wins: 0,
        losses: 0,
        points: 0,
      })),
      createdAt: new Date().toISOString(),
    };

    const store = await readStore();
    store.tournaments.unshift(newTournament);
    await appendAuditLog(store, {
      actor: newTournament.organizerName,
      action: "TOURNAMENT_CREATED",
      entityType: "tournament",
      entityId: id,
      summary: `Created ${newTournament.gameName} (${newTournament.format}) tournament: ${newTournament.title}.`,
    });
    await writeStore(store);

    return NextResponse.json({ tournament: newTournament }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create tournament." },
      { status: 500 }
    );
  }
}
