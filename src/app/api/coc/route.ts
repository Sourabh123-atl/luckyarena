import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { appendAuditLog, readStore, writeStore } from "@/lib/store";
import { normalizeCocTag, slugify } from "@/lib/utils";
import type { CocClan, CocPlayer, CocTournament } from "@/lib/types";

export async function GET() {
  const store = await readStore();
  return NextResponse.json({
    clans: store.cocClans,
    players: store.cocPlayers,
    tournaments: store.cocTournaments,
    challenges: store.cocChallenges,
    disputes: store.cocDisputes,
    champions: store.cocChampions,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = String(body?.action || "");
    const store = await readStore();

    if (action === "register_clan") {
      const clanTag = normalizeCocTag(String(body?.clanTag || ""));
      const name = String(body?.name || "").trim();
      if (!clanTag || !name) {
        return NextResponse.json(
          { error: "Clan name and unique #TAG are required." },
          { status: 400 }
        );
      }
      if (store.cocClans.some((c) => c.clanTag === clanTag)) {
        return NextResponse.json(
          { error: `Clan ${clanTag} is already registered.` },
          { status: 409 }
        );
      }

      const newClan: CocClan = {
        id: `clan-${randomUUID().slice(0, 8)}`,
        clanTag,
        name,
        description: String(body?.description || "").trim(),
        clanLevel: Math.max(1, Number(body?.clanLevel || 10)),
        warLeague: String(body?.warLeague || "Master League II"),
        leaderName: String(body?.leaderName || "Clan Leader").trim(),
        memberCount: Math.max(1, Number(body?.memberCount || 15)),
        verificationStatus: "pending",
        wins: 0,
        totalStars: 0,
        avgDestruction: 0,
        roster: Array.isArray(body?.roster)
          ? body.roster
          : [
              {
                playerTag: normalizeCocTag(String(body?.leaderTag || "#LEADER1")),
                inGameName: String(body?.leaderName || "Clan Leader"),
                townHallLevel: Math.min(18, Math.max(1, Number(body?.leaderTh || 16))),
                role: "leader",
              },
            ],
        createdAt: new Date().toISOString(),
      };

      store.cocClans.unshift(newClan);
      await appendAuditLog(store, {
        actor: newClan.leaderName,
        action: "COC_CLAN_REGISTERED",
        entityType: "coc_clan",
        entityId: newClan.id,
        summary: `Registered clan ${newClan.name} (${newClan.clanTag}) for organizer verification.`,
      });
      await writeStore(store);
      return NextResponse.json({ clan: newClan }, { status: 201 });
    }

    if (action === "register_player") {
      const playerTag = normalizeCocTag(String(body?.playerTag || ""));
      const inGameName = String(body?.inGameName || "").trim();
      if (!playerTag || !inGameName) {
        return NextResponse.json(
          { error: "Player IGN and unique #TAG are required." },
          { status: 400 }
        );
      }
      if (store.cocPlayers.some((p) => p.playerTag === playerTag)) {
        return NextResponse.json(
          { error: `Player ${playerTag} is already registered.` },
          { status: 409 }
        );
      }

      const newPlayer: CocPlayer = {
        id: `coc-p-${randomUUID().slice(0, 8)}`,
        playerTag,
        inGameName,
        townHallLevel: Math.min(18, Math.max(1, Number(body?.townHallLevel || 16))),
        trophies: Math.max(0, Number(body?.trophies || 5000)),
        warStars: Math.max(0, Number(body?.warStars || 800)),
        clanTag: body?.clanTag ? normalizeCocTag(String(body.clanTag)) : undefined,
        clanName: body?.clanName ? String(body.clanName).trim() : undefined,
        isVerified: false,
        source: body?.source === "official_api" ? "official_api" : "manual_entry",
      };

      store.cocPlayers.unshift(newPlayer);
      await appendAuditLog(store, {
        actor: inGameName,
        action: "COC_PLAYER_REGISTERED",
        entityType: "coc_player",
        entityId: newPlayer.id,
        summary: `Registered TH${newPlayer.townHallLevel} player ${newPlayer.inGameName} (${newPlayer.playerTag}).`,
      });
      await writeStore(store);
      return NextResponse.json({ player: newPlayer }, { status: 201 });
    }

    if (action === "create_tournament") {
      const title = String(body?.title || "").trim();
      if (!title) {
        return NextResponse.json(
          { error: "Tournament title is required." },
          { status: 400 }
        );
      }
      const category =
        body?.category === "individual_1v1"
          ? "individual_1v1"
          : "clan_vs_clan";

      const id = `coc-tour-${randomUUID().slice(0, 8)}`;
      const minTh = Math.min(18, Math.max(1, Number(body?.minTownHall || 15)));
      const maxTh = Math.min(18, Math.max(minTh, Number(body?.maxTownHall || 17)));

      const newTour: CocTournament = {
        id,
        slug: `${slugify(title)}-${id.slice(-4)}`,
        title,
        description: String(body?.description || "").trim(),
        category,
        format: body?.format || (category === "clan_vs_clan" ? "5v5" : "1v1_bo3"),
        bracketType: body?.bracketType || "single_elimination",
        warSize:
          category === "clan_vs_clan" ? Number(body?.warSize || 5) : undefined,
        minTownHall: minTh,
        maxTownHall: maxTh,
        thDivisionLabel: `TH ${minTh}–${maxTh}`,
        maxParticipants: Math.min(64, Math.max(2, Number(body?.maxParticipants || 16))),
        // Compliance enforcement: player participation is strictly free
        isFreeEntry: true,
        sponsorPrizeSummary: String(
          body?.sponsorPrizeSummary || "Community Honor & Sponsor-Funded Rewards"
        ).trim(),
        challengeProtocol: String(
          body?.challengeProtocol ||
            (category === "clan_vs_clan"
              ? "Arranged Friendly War (15m Prep · 45m Battle)"
              : "Arranged 1v1 Friendly Challenge (Mirror TH Base)")
        ),
        scoringRules: {
          threeStar: Number(body?.threeStar ?? 3),
          twoStar: Number(body?.twoStar ?? 2),
          oneStar: Number(body?.oneStar ?? 1),
          zeroStar: Number(body?.zeroStar ?? 0),
          tiebreaker: "destruction_percent",
        },
        organizerName: String(body?.organizerName || "Aurelius Vale").trim(),
        status: "registration_open",
        isApproved: true,
        registeredSides: [],
        fixtures: [],
        createdAt: new Date().toISOString(),
      };

      store.cocTournaments.unshift(newTour);
      await appendAuditLog(store, {
        actor: newTour.organizerName,
        action: "COC_TOURNAMENT_CREATED",
        entityType: "coc_tournament",
        entityId: id,
        summary: `Created free-to-enter CoC ${category} (${newTour.format}) tournament: ${title}.`,
      });
      await writeStore(store);
      return NextResponse.json({ tournament: newTour }, { status: 201 });
    }

    if (action === "register_side") {
      const tournamentId = String(body?.tournamentId || "");
      const name = String(body?.name || "").trim();
      const tag = normalizeCocTag(String(body?.tag || ""));
      const tournament = store.cocTournaments.find((t) => t.id === tournamentId);
      if (!tournament || !name || !tag) {
        return NextResponse.json(
          { error: "Valid tournament, name, and #TAG are required." },
          { status: 400 }
        );
      }
      if (tournament.registeredSides.some((s) => s.tag === tag)) {
        return NextResponse.json(
          { error: `${tag} is already registered in this tournament.` },
          { status: 409 }
        );
      }

      tournament.registeredSides.push({
        id: `reg-${randomUUID().slice(0, 6)}`,
        name,
        tag,
        thLevel: body?.thLevel ? Number(body.thLevel) : undefined,
        seed: tournament.registeredSides.length + 1,
        verified: true,
      });

      // Auto-pair into a fixture whenever an even number of sides is reached
      if (tournament.registeredSides.length % 2 === 0) {
        const len = tournament.registeredSides.length;
        const a = tournament.registeredSides[len - 2];
        const b = tournament.registeredSides[len - 1];
        tournament.fixtures.push({
          id: `fix-${randomUUID().slice(0, 6)}`,
          tournamentId: tournament.id,
          roundNumber: 1,
          matchNumber: tournament.fixtures.length + 1,
          sideAName: a.name,
          sideATag: a.tag,
          sideBName: b.name,
          sideBTag: b.tag,
          prepStartsAt: new Date(Date.now() + 3600_000).toISOString(),
          battleStartsAt: new Date(Date.now() + 4500_000).toISOString(),
          battleEndsAt: new Date(Date.now() + 7200_000).toISOString(),
          challengeProtocol: tournament.challengeProtocol,
          submittedStarsA: 0,
          submittedDestructionA: 0,
          submittedStarsB: 0,
          submittedDestructionB: 0,
          customPointsA: 0,
          customPointsB: 0,
          status: "scheduled",
          attacks: [],
        });
      }

      await appendAuditLog(store, {
        actor: name,
        action: "COC_SIDE_REGISTERED",
        entityType: "coc_tournament",
        entityId: tournament.id,
        summary: `Registered ${name} (${tag}) into ${tournament.title}.`,
      });
      await writeStore(store);
      return NextResponse.json({ tournament });
    }

    if (action === "post_challenge") {
      const clanName = String(body?.challengerClanName || "").trim();
      const clanTag = normalizeCocTag(String(body?.challengerClanTag || ""));
      if (!clanName || !clanTag) {
        return NextResponse.json(
          { error: "Clan name and tag are required to post a war challenge." },
          { status: 400 }
        );
      }

      const challenge = {
        id: `chal-${randomUUID().slice(0, 8)}`,
        challengerClanName: clanName,
        challengerClanTag: clanTag,
        warSize: ([5, 10, 15, 30].includes(Number(body?.warSize))
          ? Number(body?.warSize)
          : 5) as 5 | 10 | 15 | 30,
        minTownHall: Math.max(1, Number(body?.minTownHall || 15)),
        maxTownHall: Math.min(18, Number(body?.maxTownHall || 17)),
        proposedTime: body?.proposedTime || new Date(Date.now() + 86400_000).toISOString(),
        notes: String(body?.notes || "Standard Friendly War rules · Proof required.").trim(),
        status: "open" as const,
        createdAt: new Date().toISOString(),
      };

      store.cocChallenges.unshift(challenge);
      await appendAuditLog(store, {
        actor: clanName,
        action: "COC_CHALLENGE_POSTED",
        entityType: "coc_challenge",
        entityId: challenge.id,
        summary: `${clanName} (${clanTag}) posted a ${challenge.warSize}v${challenge.warSize} war challenge.`,
      });
      await writeStore(store);
      return NextResponse.json({ challenge }, { status: 201 });
    }

    if (action === "accept_challenge") {
      const challengeId = String(body?.challengeId || "");
      const clanName = String(body?.acceptedByClanName || "").trim();
      const clanTag = normalizeCocTag(String(body?.acceptedByClanTag || ""));
      const challenge = store.cocChallenges.find((c) => c.id === challengeId);
      if (!challenge || !clanName || !clanTag) {
        return NextResponse.json(
          { error: "Challenge and accepting clan details are required." },
          { status: 400 }
        );
      }
      challenge.acceptedByClanName = clanName;
      challenge.acceptedByClanTag = clanTag;
      challenge.status = "accepted";
      await appendAuditLog(store, {
        actor: clanName,
        action: "COC_CHALLENGE_ACCEPTED",
        entityType: "coc_challenge",
        entityId: challenge.id,
        summary: `${clanName} (${clanTag}) accepted ${challenge.challengerClanName}'s ${challenge.warSize}v${challenge.warSize} challenge.`,
      });
      await writeStore(store);
      return NextResponse.json({ challenge });
    }

    if (action === "submit_war_result" || action === "verify_war_result") {
      const tournamentId = String(body?.tournamentId || "");
      const fixtureId = String(body?.fixtureId || "");
      const tournament = store.cocTournaments.find((t) => t.id === tournamentId);
      const fixture = tournament?.fixtures.find((f) => f.id === fixtureId);
      if (!tournament || !fixture) {
        return NextResponse.json({ error: "Fixture not found." }, { status: 404 });
      }

      if (action === "submit_war_result") {
        fixture.submittedStarsA = Number(body?.starsA ?? 0);
        fixture.submittedDestructionA = Number(body?.destructionA ?? 0);
        fixture.submittedStarsB = Number(body?.starsB ?? 0);
        fixture.submittedDestructionB = Number(body?.destructionB ?? 0);
        fixture.inGameWarResult = String(
          body?.inGameWarResult ||
            `${fixture.sideAName} ${fixture.submittedStarsA}★ (${fixture.submittedDestructionA}%) vs ${fixture.sideBName} ${fixture.submittedStarsB}★ (${fixture.submittedDestructionB}%)`
        );
        fixture.evidenceNotes = String(body?.evidenceNotes || "Submitted with screenshot proof.");
        fixture.status = "submitted";
      } else {
        fixture.verifiedStarsA = Number(body?.starsA ?? fixture.submittedStarsA);
        fixture.verifiedDestructionA = Number(
          body?.destructionA ?? fixture.submittedDestructionA
        );
        fixture.verifiedStarsB = Number(body?.starsB ?? fixture.submittedStarsB);
        fixture.verifiedDestructionB = Number(
          body?.destructionB ?? fixture.submittedDestructionB
        );
        fixture.customPointsA = fixture.verifiedStarsA;
        fixture.customPointsB = fixture.verifiedStarsB;

        const aWins =
          fixture.verifiedStarsA > fixture.verifiedStarsB ||
          (fixture.verifiedStarsA === fixture.verifiedStarsB &&
            fixture.verifiedDestructionA >= fixture.verifiedDestructionB);
        fixture.winnerTag = aWins ? fixture.sideATag : fixture.sideBTag;
        fixture.status = "verified";

        await appendAuditLog(store, {
          actor: "organizer",
          action: "COC_WAR_RESULT_VERIFIED",
          entityType: "coc_fixture",
          entityId: fixture.id,
          summary: `Verified ${fixture.sideAName} vs ${fixture.sideBName}. Winner: ${
            aWins ? fixture.sideAName : fixture.sideBName
          } (${fixture.verifiedStarsA}★/${fixture.verifiedDestructionA}% vs ${fixture.verifiedStarsB}★/${fixture.verifiedDestructionB}%).`,
        });
      }

      await writeStore(store);
      return NextResponse.json({ tournament, fixture });
    }

    if (action === "raise_dispute") {
      const dispute = {
        id: `disp-${randomUUID().slice(0, 8)}`,
        fixtureId: String(body?.fixtureId || "fix-unknown"),
        tournamentTitle: String(body?.tournamentTitle || "Clash of Clans Tournament"),
        raisedBy: String(body?.raisedBy || "Participant").trim(),
        reason: String(body?.reason || "Score discrepancy").trim(),
        evidenceUrl: body?.evidenceUrl ? String(body.evidenceUrl) : undefined,
        status: "open" as const,
        createdAt: new Date().toISOString(),
      };
      store.cocDisputes.unshift(dispute);
      await appendAuditLog(store, {
        actor: dispute.raisedBy,
        action: "COC_DISPUTE_RAISED",
        entityType: "coc_dispute",
        entityId: dispute.id,
        summary: `Dispute opened for ${dispute.tournamentTitle}: ${dispute.reason}`,
      });
      await writeStore(store);
      return NextResponse.json({ dispute }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "CoC API action failed." },
      { status: 500 }
    );
  }
}
