"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, History, ShieldCheck, Trophy } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatShortDate } from "@/lib/utils";
import type { GiveawayDrawLog, GiveawayPlatform } from "@/lib/types";

const PLATFORM_FILTERS: Array<{ id: "all" | GiveawayPlatform; label: string }> = [
  { id: "all", label: "All Platforms" },
  { id: "youtube", label: "YouTube" },
  { id: "instagram", label: "Instagram" },
  { id: "discord", label: "Discord" },
  { id: "tiktok", label: "TikTok" },
  { id: "facebook", label: "Facebook" },
  { id: "manual", label: "Manual" },
];

export default function GiveawayHistoryPage() {
  const { toast } = useToast();
  const [draws, setDraws] = React.useState<GiveawayDrawLog[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState<"all" | GiveawayPlatform>("all");
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/giveaways/history")
      .then((r) => r.json())
      .then((d) => setDraws(d.draws || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered =
    filter === "all" ? draws : draws.filter((d) => d.platform === filter);

  const handleShare = async (drawId: string) => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/winners/${drawId}`
        : `/winners/${drawId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(drawId);
      toast({
        title: "Result URL copied",
        description: "Shareable winner reveal link copied to clipboard.",
        type: "success",
      });
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast({ title: "Share URL", description: url, type: "info" });
    }
  };

  return (
    <AppShell
      title="Winner History & Audit Archive"
      subtitle="Every server-side giveaway draw with SHA-256 participant pool hashes, winner profiles, and reveal cards"
    >
      <div className="flex flex-wrap gap-2">
        {PLATFORM_FILTERS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setFilter(p.id)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              filter === p.id
                ? "border-[#6366F1] bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-[#F5F5FF]"
                : "border-[#302D55] bg-[#171632] text-[#A5A4C4] hover:border-[#6366F1]/60 hover:text-[#F5F5FF]"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="No Giveaways Drawn Yet"
          description="Run your first YouTube, Instagram, TikTok, Facebook, or manual giveaway to create an auditable winner record."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((draw) => {
            const primary = draw.winners[0];
            return (
              <Card key={draw.id} hoverable className="p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="flex min-w-0 items-start gap-4">
                    <div className="font-display flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#8B5CF6]/50 bg-gradient-to-br from-[#6366F1]/25 to-[#8B5CF6]/25 text-base font-bold text-[#A78BFA]">
                      {primary ? (
                        primary.username.replace(/^@/, "").slice(0, 2).toUpperCase()
                      ) : (
                        <Trophy className="h-5 w-5" />
                      )}
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="primary">{draw.platform.toUpperCase()}</Badge>
                        <Badge variant="success">
                          <ShieldCheck className="h-3 w-3" />
                          {draw.rngAlgorithm}
                        </Badge>
                        <span className="tabular-nums text-xs text-[#A5A4C4]">
                          {formatShortDate(draw.drawnAt)}
                        </span>
                      </div>
                      <h2 className="font-display text-lg font-bold text-[#F5F5FF] sm:text-xl">
                        {draw.giveawayTitle}
                      </h2>
                      <p className="text-xs text-[#A5A4C4]">
                        Winner(s):{" "}
                        <span className="font-semibold text-[#A78BFA]">
                          {draw.winners.map((w) => w.username).join(", ")}
                        </span>{" "}
                        · Eligible Pool: {draw.eligibleCount.toLocaleString()} · SHA-256:{" "}
                        <code className="text-[#F5F5FF]/80">
                          {draw.snapshotSha256.slice(0, 14)}...
                        </code>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleShare(draw.id)}
                    >
                      {copiedId === draw.id ? (
                        <Check className="h-3.5 w-3.5 text-[#A78BFA]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedId === draw.id ? "Copied" : "Share Result"}
                    </Button>
                    <Link
                      href={`/winners/${draw.id}`}
                      className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-4 text-xs font-semibold text-[#F5F5FF] hover:from-[#5558E6] hover:to-[#7C4DFF]"
                    >
                      View Winner Reveal
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
