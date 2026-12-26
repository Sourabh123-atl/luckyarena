"use client";

import React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PlusCircle, Shield, Trophy } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Card,
  EmptyState,
  Input,
  Skeleton,
} from "@/components/ui/primitives";
import { TournamentCard } from "@/components/tournaments/TournamentCard";
import { DEFAULT_GAMES, getGameBanner } from "@/lib/games";
import type { GameConfig, SiteAssets, Tournament } from "@/lib/types";

export function ExploreTournamentsClient() {
  const searchParams = useSearchParams();
  const paramGame = searchParams.get("game") || "all";
  const [filterOverride, setFilterOverride] = React.useState<{
    fromParam: string;
    game: string;
  } | null>(null);
  const gameFilter =
    filterOverride && filterOverride.fromParam === paramGame
      ? filterOverride.game
      : paramGame;
  const setGameFilter = (game: string) =>
    setFilterOverride({ fromParam: paramGame, game });
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [tournaments, setTournaments] = React.useState<Tournament[]>([]);
  const [games, setGames] = React.useState<GameConfig[]>(DEFAULT_GAMES);
  const [siteAssets, setSiteAssets] = React.useState<SiteAssets | undefined>();
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/tournaments").then((r) => r.json()),
      fetch("/api/assets").then((r) => r.json()).catch(() => null),
    ])
      .then(([d, a]) => {
        setTournaments(d.tournaments || []);
        if (Array.isArray(a?.games)) setGames(a.games);
        if (a?.siteAssets) setSiteAssets(a.siteAssets);
      })
      .finally(() => setLoading(false));
  }, []);

  const gamePills = [
    { slug: "all", label: "All Games" },
    ...games
      .filter((g) => g.slug !== "clash-of-clans" && g.slug !== "other-games")
      .map((g) => ({ slug: g.slug, label: g.name })),
  ];

  const filtered = tournaments.filter((t) => {
    if (gameFilter !== "all" && t.gameSlug !== gameFilter) return false;
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    if (
      query.trim() &&
      !t.title.toLowerCase().includes(query.toLowerCase()) &&
      !t.gameName.toLowerCase().includes(query.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <AppShell
      title="Gaming Tournaments"
      subtitle="Reusable tournament engine across Brawl Stars, Hay Day, Clash Royale, BGMI, Free Fire, Valorant, Minecraft, and custom games"
      actions={
        <Link
          href="/tournaments/create"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-4 text-xs font-semibold text-[#F5F5FF]"
        >
          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Create Tournament
        </Link>
      }
    >
      {/* Flagship CoC Callout */}
      <Card className="flex flex-col justify-between gap-4 border-[#6366F1]/50 bg-gradient-to-r from-[#171632] to-[#1D1B3B] p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#6366F1]/20 text-[#A78BFA]">
            <Shield className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-bold text-[#F5F5FF]">
              Clash of Clans Flagship Tournaments &amp; Clan Wars
            </p>
            <p className="text-xs text-[#A5A4C4]">
              5v5, 10v10, 15v15, 30v30 Clan Wars, Town Hall 1v1 brackets, War Challenge Marketplace &amp; Clan Rankings.
            </p>
          </div>
        </div>
        <Link
          href="/coc"
          className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-4 text-xs font-semibold text-[#F5F5FF]"
        >
          Open CoC Flagship Hub
        </Link>
      </Card>

      {/* Filters */}
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div className="flex flex-wrap gap-2">
          {gamePills.map((g) => (
            <button
              key={g.slug}
              type="button"
              onClick={() => setGameFilter(g.slug)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                gameFilter === g.slug
                  ? "border-[#6366F1] bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-[#F5F5FF]"
                  : "border-[#302D55] bg-[#171632] text-[#A5A4C4] hover:border-[#6366F1]/60 hover:text-[#F5F5FF]"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
        <div className="w-full md:w-64">
          <Input
            aria-label="Search tournaments"
            placeholder="Search tournaments..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Tournament Lifecycle Status Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "all", label: "All Statuses" },
          { id: "live", label: "Live Now" },
          { id: "registration_open", label: "Registration Open" },
          { id: "upcoming", label: "Upcoming" },
          { id: "completed", label: "Completed" },
        ].map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setStatusFilter(st.id)}
            className={`rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
              statusFilter === st.id
                ? "border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]"
                : "border-[#232D4B] bg-[#0D111C] text-[#A5AEC8] hover:border-[#8B5CF6]"
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Trophy className="h-5 w-5" />}
          title="No Matching Tournaments"
          description="Try selecting a different game filter or create a new tournament."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t) => (
            <TournamentCard
              key={t.id}
              tournament={t}
              bannerUrl={getGameBanner(t.gameSlug, siteAssets, games)}
            />
          ))}
        </div>
      )}
    </AppShell>
  );
}
