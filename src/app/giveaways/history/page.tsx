"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, History, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { formatShortDate } from "@/lib/utils";
import type { GiveawayDrawLog } from "@/lib/types";

export default function GiveawayHistoryPage() {
  const [draws, setDraws] = React.useState<GiveawayDrawLog[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/giveaways/history")
      .then((r) => r.json())
      .then((d) => setDraws(d.draws || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="Winner History & Audit Archive"
      subtitle="Every server-side giveaway draw with SHA-256 participant pool hashes and downloadable certificates"
    >
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : draws.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="No Giveaways Drawn Yet"
          description="Run your first YouTube, Instagram, or manual giveaway to create an auditable winner record."
        />
      ) : (
        <div className="space-y-4">
          {draws.map((draw) => (
            <Card key={draw.id} hoverable className="p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{draw.platform.toUpperCase()}</Badge>
                    <Badge variant="success">
                      <ShieldCheck className="h-3 w-3" />
                      {draw.rngAlgorithm}
                    </Badge>
                    <span className="text-xs text-[#929292]">
                      {formatShortDate(draw.drawnAt)}
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-[#F5F0E8]">
                    {draw.giveawayTitle}
                  </h2>
                  <p className="text-xs text-[#929292]">
                    Winners:{" "}
                    <span className="font-medium text-[#D4AF72]">
                      {draw.winners.map((w) => w.username).join(", ")}
                    </span>{" "}
                    · Eligible Pool: {draw.eligibleCount} · SHA-256:{" "}
                    <code className="text-[#F5F0E8]/70">
                      {draw.snapshotSha256.slice(0, 16)}...
                    </code>
                  </p>
                </div>

                <Link
                  href={`/winners/${draw.id}`}
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-md border border-[#D4AF72]/50 bg-[#101010] px-4 text-xs font-semibold text-[#D4AF72] hover:border-[#D4AF72]"
                >
                  View Certificate
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
