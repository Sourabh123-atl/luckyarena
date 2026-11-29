"use client";

import React from "react";
import { Copy, PlusCircle, UserPlus, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/auth/auth-context";
import { Badge, Button, Card, Input, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import type { TeamRecord } from "@/lib/types";

export default function TeamsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [teams, setTeams] = React.useState<TeamRecord[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [name, setName] = React.useState("");
  const [tag, setTag] = React.useState("");
  const [game, setGame] = React.useState("BGMI");

  const [joinCode, setJoinCode] = React.useState("");
  const [joinName, setJoinName] = React.useState("");

  const loadTeams = React.useCallback(() => {
    fetch("/api/teams")
      .then((r) => r.json())
      .then((d) => setTeams(d.teams || []))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create",
        name,
        tag,
        game,
        captainName: user?.displayName || "Captain",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Team creation failed", description: data.error, type: "error" });
      return;
    }
    setName("");
    setTag("");
    toast({
      title: "Team created",
      description: `Invite code: ${data.team.inviteCode}`,
      type: "success",
    });
    loadTeams();
  };

  const handleJoinTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "join",
        inviteCode: joinCode,
        memberName: joinName || user?.displayName || "Player",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Join failed", description: data.error, type: "error" });
      return;
    }
    setJoinCode("");
    setJoinName("");
    toast({
      title: `Joined ${data.team.name}`,
      type: "success",
    });
    loadTeams();
  };

  return (
    <AppShell
      title="My Teams & Squad Invitations"
      subtitle="Create esports rosters and share invite codes for Duo, Squad, and 5v5 tournaments"
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="font-display text-lg font-semibold text-[#F5F0E8]">
              Create New Team
            </h2>
            <form onSubmit={handleCreateTeam} className="mt-4 space-y-3">
              <Input
                aria-label="Team name"
                placeholder="Team Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                aria-label="Team tag"
                placeholder="Short Tag (e.g. OBS)"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                required
              />
              <Input
                aria-label="Primary game"
                placeholder="Game (BGMI, Valorant, Free Fire...)"
                value={game}
                onChange={(e) => setGame(e.target.value)}
              />
              <Button type="submit" className="w-full">
                <PlusCircle className="h-4 w-4" />
                Create Team Roster
              </Button>
            </form>
          </Card>

          <Card className="p-6">
            <h2 className="font-display text-lg font-semibold text-[#F5F0E8]">
              Join by Invite Code
            </h2>
            <form onSubmit={handleJoinTeam} className="mt-4 space-y-3">
              <Input
                aria-label="Invite code"
                placeholder="LA-SVR-9041"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                required
              />
              <Input
                aria-label="Your in-game name"
                placeholder="Your In-Game Name"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                required
              />
              <Button type="submit" variant="outline" className="w-full">
                <UserPlus className="h-4 w-4" />
                Join Team
              </Button>
            </form>
          </Card>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
          {loading ? (
            <Skeleton className="h-48 w-full sm:col-span-2" />
          ) : (
            teams.map((t) => (
              <Card key={t.id} className="p-5">
                <div className="flex items-center justify-between">
                  <Badge>{t.game}</Badge>
                  <span className="font-mono text-xs text-[#D4AF72]">[{t.tag}]</span>
                </div>
                <h3 className="font-display mt-3 flex items-center gap-2 text-xl font-semibold text-[#F5F0E8]">
                  <Users className="h-4 w-4 text-[#D4AF72]" />
                  {t.name}
                </h3>
                <ul className="mt-3 space-y-1 text-xs text-[#929292]">
                  {t.members.map((m) => (
                    <li key={m}>• {m}</li>
                  ))}
                </ul>
                <div className="mt-4 flex items-center justify-between border-t border-[#303030] pt-3">
                  <span className="font-mono text-xs text-[#F5F0E8]">
                    {t.inviteCode}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard?.writeText(t.inviteCode);
                      toast({ title: "Invite code copied", type: "success" });
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Invite
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
