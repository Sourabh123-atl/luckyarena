import { NextResponse } from "next/server";
import { generateMatchesForBracket } from "@/lib/brackets";
import { appendAuditLog, readStore, writeStore } from "@/lib/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const store = await readStore();
  const tournament = store.tournaments.find(
    (t) => t.id === id || t.slug === id
  );
  if (!tournament) {
    return NextResponse.json({ error: "Tournament not found." }, { status: 404 });
  }
  return NextResponse.json({ tournament });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const store = await readStore();
    const tournament = store.tournaments.find(
      (t) => t.id === id || t.slug === id
    );

    if (!tournament) {
      return NextResponse.json({ error: "Tournament not found." }, { status: 404 });
    }

    const action = String(body?.action || "");

    if (action === "register") {
      const name = String(body?.participantName || "").trim();
      if (!name) {
        return NextResponse.json(
          { error: "Player or team name is required." },
          { status: 400 }
        );
      }
      if (tournament.registeredParticipants.includes(name)) {
        return NextResponse.json(
          { error: `${name} is already registered.` },
          { status: 409 }
        );
      }
      if (tournament.registeredParticipants.length >= tournament.maxParticipants) {
        return NextResponse.json(
          { error: "Tournament capacity is full." },
          { status: 400 }
        );
      }
      tournament.registeredParticipants.push(name);
      tournament.standings.push({
        rank: tournament.standings.length + 1,
        participantName: name,
        played: 0,
        wins: 0,
        losses: 0,
        points: 0,
      });
      await appendAuditLog(store, {
        actor: name,
        action: "TOURNAMENT_REGISTERED",
        entityType: "tournament",
        entityId: tournament.id,
        summary: `${name} registered for ${tournament.title}.`,
      });
    } else if (action === "generate_bracket") {
      if (tournament.registeredParticipants.length < 2) {
        return NextResponse.json(
          { error: "At least 2 registered participants are needed to generate brackets." },
          { status: 400 }
        );
      }
      tournament.matches = generateMatchesForBracket(
        tournament.id,
        tournament.registeredParticipants,
        tournament.bracketType
      );
      tournament.status = "live";
      await appendAuditLog(store, {
        actor: "organizer",
        action: "BRACKET_GENERATED",
        entityType: "tournament",
        entityId: tournament.id,
        summary: `Generated ${tournament.matches.length} bracket matches for ${tournament.title}.`,
      });
    } else if (action === "report_match") {
      const matchId = String(body?.matchId || "");
      const scoreA = Number(body?.scoreA ?? 0);
      const scoreB = Number(body?.scoreB ?? 0);
      const approve = Boolean(body?.approve);

      const match = tournament.matches.find((m) => m.id === matchId);
      if (!match) {
        return NextResponse.json({ error: "Match not found." }, { status: 404 });
      }

      match.scoreA = scoreA;
      match.scoreB = scoreB;
      match.proofNote = body?.proofNote ? String(body.proofNote) : match.proofNote;

      if (approve) {
        match.status = "verified";
        match.winner =
          scoreA >= scoreB ? match.participantA : match.participantB;

        // Advance winner into next round placeholder if applicable
        const nextRoundMatches = tournament.matches.filter(
          (m) => m.roundNumber === match.roundNumber + 1 && m.bracketSide !== "losers"
        );
        for (const nextMatch of nextRoundMatches) {
          if (nextMatch.participantA === "TBD") {
            nextMatch.participantA = match.winner;
            break;
          }
          if (nextMatch.participantB === "TBD") {
            nextMatch.participantB = match.winner;
            break;
          }
        }

        // Update standings
        const updateStanding = (name: string, won: boolean, pts: number) => {
          let row = tournament.standings.find((s) => s.participantName === name);
          if (!row) {
            row = {
              rank: tournament.standings.length + 1,
              participantName: name,
              played: 0,
              wins: 0,
              losses: 0,
              points: 0,
            };
            tournament.standings.push(row);
          }
          row.played += 1;
          if (won) row.wins += 1;
          else row.losses += 1;
          row.points += won ? Math.max(3, pts) : pts;
        };

        if (match.participantA !== "BYE" && match.participantA !== "TBD") {
          updateStanding(
            match.participantA,
            match.winner === match.participantA,
            scoreA
          );
        }
        if (match.participantB !== "BYE" && match.participantB !== "TBD") {
          updateStanding(
            match.participantB,
            match.winner === match.participantB,
            scoreB
          );
        }

        tournament.standings.sort((a, b) => b.points - a.points || b.wins - a.wins);
        tournament.standings.forEach((s, idx) => {
          s.rank = idx + 1;
        });

        await appendAuditLog(store, {
          actor: "organizer",
          action: "MATCH_VERIFIED",
          entityType: "match",
          entityId: match.id,
          summary: `Verified ${match.participantA} (${scoreA}) vs ${match.participantB} (${scoreB}). Winner: ${match.winner}.`,
        });
      } else {
        match.status = "submitted";
      }
    }

    await writeStore(store);
    return NextResponse.json({ tournament });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update tournament." },
      { status: 500 }
    );
  }
}
