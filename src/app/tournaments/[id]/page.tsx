"use client";

import React, { Suspense } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, GitBranch, Trophy, UserPlus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import type { Tournament } from "@/lib/types";

function TournamentDetailInner() {
  const params = useParams<{ id: string }>();
  const { toast } = useToast();
  const [tournament, setTournament] = React.useState<Tournament | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [regName, setRegName] = React.useState("");
  const [scores, setScores] = React.useState<
    Record<string, { a: number; b: number }>
  >({});

  const tournamentId = params?.id;

  React.useEffect(() => {
    if (!tournamentId) return;
    fetch(`/api/tournaments/${encodeURIComponent(tournamentId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setTournament(d?.tournament || null))
      .finally(() => setLoading(false));
  }, [tournamentId]);

  const callAction = async (payload: Record<string, unknown>, successMsg: string) => {
    if (!tournament) return;
    const res = await fetch(`/api/tournaments/${tournament.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Action failed", description: data.error, type: "error" });
      return;
    }
    setTournament(data.tournament);
    toast({ title: successMsg, type: "success" });
  };

  if (loading) {
    return (
      <AppShell title="Tournament Details">
        <Skeleton className="h-64 w-full" />
      </AppShell>
    );
  }

  if (!tournament) {
    return (
      <AppShell title="Tournament Not Found">
        <EmptyState
          icon={<Trophy className="h-5 w-5" />}
          title="Tournament Not Found"
          description="This tournament ID does not exist or has been archived."
        />
      </AppShell>
    );
  }

  return (
    <AppShell
      title={tournament.title}
      subtitle={`${tournament.gameName} · ${tournament.format.toUpperCase()} · ${tournament.bracketType.replace("_", " ")}`}
      actions={
        <Button
          size="sm"
          onClick={() =>
            callAction(
              { action: "generate_bracket" },
              "Match brackets regenerated from registered teams"
            )
          }
        >
          <GitBranch className="h-3.5 w-3.5" />
          Generate Brackets
        </Button>
      }
    >
      {/* Header Summary & Registration */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <div className="flex flex-wrap gap-2">
            <Badge>{tournament.gameName}</Badge>
            <Badge variant="success">{tournament.status.replace("_", " ")}</Badge>
            <Badge variant="neutral">
              {tournament.registeredParticipants.length}/{tournament.maxParticipants}{" "}
              Participants
            </Badge>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-[#929292]">
            {tournament.description}
          </p>
          <div className="mt-4 rounded-lg border border-[#303030] bg-[#101010] p-4 text-xs">
            <p className="font-semibold text-[#D4AF72]">
              Prize: {tournament.prizeInfo}
            </p>
            <p className="mt-1 text-[#929292]">Rules: {tournament.rulesText}</p>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-lg font-semibold text-[#F5F0E8]">
            Register Player / Team
          </h2>
          <div className="mt-4 flex gap-2">
            <Input
              aria-label="Team or player name"
              placeholder="Team or Player Name"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
            />
            <Button
              onClick={() => {
                callAction(
                  { action: "register", participantName: regName },
                  `${regName} registered`
                );
                setRegName("");
              }}
            >
              <UserPlus className="h-4 w-4" />
              Join
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {tournament.registeredParticipants.map((p) => (
              <span
                key={p}
                className="rounded border border-[#303030] bg-[#101010] px-2.5 py-1 text-xs text-[#F5F0E8]"
              >
                {p}
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* Match Brackets & Score Approval */}
      <Card className="p-6">
        <h2 className="font-display text-xl font-semibold text-[#F5F0E8]">
          Match Brackets &amp; Score Reporting
        </h2>
        <div className="mt-4 space-y-3">
          {tournament.matches.length === 0 ? (
            <EmptyState
              icon={<GitBranch className="h-5 w-5" />}
              title="No Matches Generated Yet"
              description="Register at least 2 teams and click Generate Brackets above."
            />
          ) : (
            tournament.matches.map((m) => {
              const curr = scores[m.id] || { a: m.scoreA, b: m.scoreB };
              return (
                <div
                  key={m.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-[#303030] bg-[#141414] p-4 md:flex-row md:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge>
                        R{m.roundNumber} · M{m.matchNumber}
                      </Badge>
                      <Badge
                        variant={m.status === "verified" ? "success" : "warning"}
                      >
                        {m.status.toUpperCase()}
                      </Badge>
                    </div>
                    <p className="mt-2 text-base font-semibold text-[#F5F0E8]">
                      {m.participantA}{" "}
                      <span className="mx-2 text-xs text-[#929292]">vs</span>{" "}
                      {m.participantB}
                    </p>
                    {m.winner && (
                      <p className="mt-1 text-xs text-[#D4AF72]">
                        Winner: {m.winner} ({m.scoreA} - {m.scoreB})
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      aria-label={`${m.participantA} score`}
                      type="number"
                      className="w-20"
                      value={curr.a}
                      onChange={(e) =>
                        setScores((prev) => ({
                          ...prev,
                          [m.id]: { ...curr, a: Number(e.target.value) },
                        }))
                      }
                    />
                    <span className="text-xs text-[#929292]">:</span>
                    <Input
                      aria-label={`${m.participantB} score`}
                      type="number"
                      className="w-20"
                      value={curr.b}
                      onChange={(e) =>
                        setScores((prev) => ({
                          ...prev,
                          [m.id]: { ...curr, b: Number(e.target.value) },
                        }))
                      }
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        callAction(
                          {
                            action: "report_match",
                            matchId: m.id,
                            scoreA: curr.a,
                            scoreB: curr.b,
                            approve: false,
                          },
                          "Match score submitted for approval"
                        )
                      }
                    >
                      Submit
                    </Button>
                    <Button
                      size="sm"
                      onClick={() =>
                        callAction(
                          {
                            action: "report_match",
                            matchId: m.id,
                            scoreA: curr.a,
                            scoreB: curr.b,
                            approve: true,
                          },
                          "Match score verified & winner advanced"
                        )
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      {/* Leaderboard */}
      <Card className="p-6">
        <h2 className="font-display text-xl font-semibold text-[#F5F0E8]">
          Tournament Leaderboard
        </h2>
        <div className="mt-4 overflow-x-auto rounded-lg border border-[#303030]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#303030] bg-[#141414] text-xs text-[#929292] uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Rank
                </th>
                <th scope="col" className="px-4 py-3">
                  Participant
                </th>
                <th scope="col" className="px-4 py-3">
                  Played
                </th>
                <th scope="col" className="px-4 py-3">
                  W / L
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Points
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#303030] bg-[#101010]">
              {tournament.standings.map((row) => (
                <tr key={row.participantName}>
                  <td className="px-4 py-3 font-semibold text-[#D4AF72]">
                    #{row.rank}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#F5F0E8]">
                    {row.participantName}
                  </td>
                  <td className="px-4 py-3 text-[#929292]">{row.played}</td>
                  <td className="px-4 py-3 text-[#929292]">
                    {row.wins}W - {row.losses}L
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-[#F5F0E8]">
                    {row.points}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  );
}

export default function TournamentDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#101010] p-8">
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <TournamentDetailInner />
    </Suspense>
  );
}
