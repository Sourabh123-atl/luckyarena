"use client";

import React from "react";
import { Crown, Trophy } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, Skeleton } from "@/components/ui/primitives";
import type { CocClan, Tournament } from "@/lib/types";

export default function LeaderboardPage() {
  const [clans, setClans] = React.useState<CocClan[]>([]);
  const [tournaments, setTournaments] = React.useState<Tournament[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/coc").then((r) => r.json()),
      fetch("/api/tournaments").then((r) => r.json()),
    ])
      .then(([c, t]) => {
        setClans(c.clans || []);
        setTournaments(t.tournaments || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="Global Leaderboards"
      subtitle="Clash of Clans flagship clan standings and multi-game tournament points"
    >
      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <h2 className="font-display flex items-center gap-2 text-xl font-semibold text-[#F5F5FF]">
              <Crown className="h-5 w-5 text-[#A78BFA]" />
              Clash of Clans Clan Standings
            </h2>
            <div className="mt-4 space-y-3">
              {[...clans]
                .sort((a, b) => b.totalStars - a.totalStars)
                .map((clan, idx) => (
                  <div
                    key={clan.id}
                    className="flex items-center justify-between rounded-lg border border-[#302D55] bg-[#100F26] px-4 py-3"
                  >
                    <div>
                      <span className="mr-2 font-semibold text-[#A78BFA]">
                        #{idx + 1}
                      </span>
                      <span className="font-medium text-[#F5F5FF]">
                        {clan.name}
                      </span>
                      <span className="ml-2 font-mono text-xs text-[#A5A4C4]">
                        {clan.clanTag}
                      </span>
                    </div>
                    <Badge>{clan.totalStars}★</Badge>
                  </div>
                ))}
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="font-display flex items-center gap-2 text-xl font-semibold text-[#F5F5FF]">
              <Trophy className="h-5 w-5 text-[#A78BFA]" />
              Multi-Game Standings
            </h2>
            <div className="mt-4 space-y-4">
              {tournaments
                .filter((t) => t.standings.length > 0)
                .map((t) => (
                  <div
                    key={t.id}
                    className="rounded-lg border border-[#302D55] bg-[#100F26] p-4"
                  >
                    <p className="text-xs font-semibold text-[#A78BFA]">
                      {t.gameName} · {t.title}
                    </p>
                    <div className="mt-2 space-y-1.5 text-sm">
                      {t.standings.slice(0, 3).map((s) => (
                        <div key={s.participantName} className="flex justify-between">
                          <span>
                            #{s.rank} {s.participantName}
                          </span>
                          <span className="font-semibold text-[#A78BFA]">
                            {s.points} pts
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
