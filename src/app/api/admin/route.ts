import { NextResponse } from "next/server";
import { appendAuditLog, readStore, writeStore } from "@/lib/store";
import type { UserRole } from "@/lib/types";

export async function GET() {
  const store = await readStore();
  return NextResponse.json({
    users: store.users,
    clans: store.cocClans,
    players: store.cocPlayers,
    tournaments: store.tournaments,
    cocTournaments: store.cocTournaments,
    disputes: store.cocDisputes,
    auditLogs: store.auditLogs,
  });
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const action = String(body?.action || "");
    const store = await readStore();

    if (action === "verify_clan") {
      const clan = store.cocClans.find((c) => c.id === body?.clanId);
      if (!clan) {
        return NextResponse.json({ error: "Clan not found." }, { status: 404 });
      }
      clan.verificationStatus =
        body?.status === "rejected" ? "rejected" : "verified";
      await appendAuditLog(store, {
        actor: "admin",
        action: "ADMIN_CLAN_VERIFICATION",
        entityType: "coc_clan",
        entityId: clan.id,
        summary: `Marked clan ${clan.name} (${clan.clanTag}) as ${clan.verificationStatus}.`,
      });
    } else if (action === "verify_player") {
      const player = store.cocPlayers.find((p) => p.id === body?.playerId);
      if (!player) {
        return NextResponse.json({ error: "Player not found." }, { status: 404 });
      }
      player.isVerified = Boolean(body?.isVerified ?? true);
      await appendAuditLog(store, {
        actor: "admin",
        action: "ADMIN_PLAYER_VERIFICATION",
        entityType: "coc_player",
        entityId: player.id,
        summary: `Set ${player.inGameName} (${player.playerTag}) verified=${player.isVerified}.`,
      });
    } else if (action === "resolve_dispute") {
      const dispute = store.cocDisputes.find((d) => d.id === body?.disputeId);
      if (!dispute) {
        return NextResponse.json({ error: "Dispute not found." }, { status: 404 });
      }
      dispute.status = body?.status === "dismissed" ? "dismissed" : "resolved";
      dispute.resolutionNotes = String(
        body?.resolutionNotes || "Reviewed screenshot logs and updated official bracket standing."
      );
      await appendAuditLog(store, {
        actor: "admin",
        action: "ADMIN_DISPUTE_RESOLVED",
        entityType: "coc_dispute",
        entityId: dispute.id,
        summary: `${dispute.status.toUpperCase()} dispute on ${dispute.tournamentTitle}.`,
      });
    } else if (action === "update_user") {
      const user = store.users.find((u) => u.id === body?.userId);
      if (!user) {
        return NextResponse.json({ error: "User not found." }, { status: 404 });
      }
      if (body?.role && ["user", "organizer", "admin"].includes(body.role)) {
        user.role = body.role as UserRole;
      }
      if (typeof body?.isSuspended === "boolean") {
        user.isSuspended = body.isSuspended;
      }
      await appendAuditLog(store, {
        actor: "admin",
        action: "ADMIN_USER_UPDATED",
        entityType: "user",
        entityId: user.id,
        summary: `Updated ${user.username} role=${user.role}, suspended=${Boolean(
          user.isSuspended
        )}.`,
      });
    } else {
      return NextResponse.json({ error: "Unsupported admin action." }, { status: 400 });
    }

    await writeStore(store);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin operation failed." },
      { status: 500 }
    );
  }
}
