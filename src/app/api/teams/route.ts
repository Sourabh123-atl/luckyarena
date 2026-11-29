import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { appendAuditLog, readStore, writeStore } from "@/lib/store";
import type { TeamRecord } from "@/lib/types";

export async function GET() {
  const store = await readStore();
  return NextResponse.json({ teams: store.teams || [] });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = String(body?.action || "create");
    const store = await readStore();
    if (!Array.isArray(store.teams)) store.teams = [];

    if (action === "join") {
      const inviteCode = String(body?.inviteCode || "").trim().toUpperCase();
      const memberName = String(body?.memberName || "").trim();
      const team = store.teams.find((t) => t.inviteCode === inviteCode);
      if (!team || !memberName) {
        return NextResponse.json(
          { error: "Valid invite code and player name are required." },
          { status: 400 }
        );
      }
      if (!team.members.includes(memberName)) {
        team.members.push(memberName);
        await appendAuditLog(store, {
          actor: memberName,
          action: "TEAM_MEMBER_JOINED",
          entityType: "team",
          entityId: team.id,
          summary: `${memberName} joined team ${team.name} [${team.tag}].`,
        });
        await writeStore(store);
      }
      return NextResponse.json({ team });
    }

    const name = String(body?.name || "").trim();
    const tag = String(body?.tag || "").trim().toUpperCase();
    const game = String(body?.game || "BGMI").trim();
    const captainName = String(body?.captainName || "Captain").trim();

    if (!name || !tag) {
      return NextResponse.json(
        { error: "Team name and tag are required." },
        { status: 400 }
      );
    }

    const inviteCode = `LA-${tag.slice(0, 4)}-${Math.floor(
      1000 + Math.random() * 9000
    )}`;
    const team: TeamRecord = {
      id: `team-${randomUUID().slice(0, 8)}`,
      captainUsername: captainName,
      name,
      tag,
      game,
      inviteCode,
      members: [`${captainName} (Captain)`],
      createdAt: new Date().toISOString(),
    };

    store.teams.unshift(team);
    await appendAuditLog(store, {
      actor: captainName,
      action: "TEAM_CREATED",
      entityType: "team",
      entityId: team.id,
      summary: `Created ${game} team ${name} [${tag}].`,
    });
    await writeStore(store);
    return NextResponse.json({ team }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Team action failed." },
      { status: 500 }
    );
  }
}
