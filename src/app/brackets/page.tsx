"use client";

import React from "react";
import Link from "next/link";
import { GitBranch } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, Skeleton } from "@/components/ui/primitives";
import type { Tournament } from "@/lib/types";

export default function BracketsPage() {
  const [tournaments, setTournaments] = React.useState<Tournament[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/tournaments")
      .then((r) => r.json())
      .then((d) => setTournaments(d.tournaments || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="Match Brackets"
      subtitle="Live Single Elimination, Double Elimination, and League match trees"
    >
      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="space-y-6">
          {tournaments
            .filter((t) => t.matches.length > 0)
            .map((t) => (
              <Card key={t.id} className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Badge>{t.gameName}</Badge>
                    <h2 className="font-display mt-2 text-xl font-semibold text-[#F5F0E8]">
                      {t.title}
                    </h2>
                  </div>
                  <Link
                    href={`/tournaments/${t.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF72] hover:underline"
                  >
                    <GitBranch className="h-3.5 w-3.5" />
                    Manage Match Scores
                  </Link>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  {t.matches.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg border border-[#303030] bg-[#101010] p-4"
                    >
                      <div className="flex justify-between text-[11px] text-[#929292]">
                        <span>
                          Round {m.roundNumber} · #{m.matchNumber}
                        </span>
                        <span className="text-[#D4AF72] uppercase">
                          {m.status}
                        </span>
                      </div>
                      <div className="mt-2 space-y-1.5 text-sm">
                        <div className="flex justify-between">
                          <span className="font-medium text-[#F5F0E8]">
                            {m.participantA}
                          </span>
                          <span className="font-semibold text-[#D4AF72]">
                            {m.scoreA}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="font-medium text-[#F5F0E8]">
                            {m.participantB}
                          </span>
                          <span className="font-semibold text-[#D4AF72]">
                            {m.scoreB}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
        </div>
      )}
    </AppShell>
  );
}
