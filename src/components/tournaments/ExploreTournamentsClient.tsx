"use client";

import React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Gamepad2, PlusCircle, Shield, Trophy } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Card,
  EmptyState,
  Input,
  Skeleton,
} from "@/components/ui/primitives";
import { formatShortDate } from "@/lib/utils";
import type { Tournament } from "@/lib/types";

const GAMES = [
  { slug: "all", label: "All Multi-Game" },
  { slug: "bgmi", label: "BGMI" },
  { slug: "free-fire", label: "Free Fire" },
  { slug: "valorant", label: "Valorant" },
  { slug: "minecraft", label: "Minecraft" },
];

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
  const [tournaments, setTournaments] = React.useState<Tournament[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/tournaments")
      .then((r) => r.json())
      .then((d) => setTournaments(d.tournaments || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = tournaments.filter((t) => {
    if (gameFilter !== "all" && t.gameSlug !== gameFilter) return false;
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
      title="Explore Tournaments"
      subtitle="Reusable multi-game tournament engine for BGMI, Free Fire, Valorant, Minecraft, and custom games"
      actions={
        <Link
          href="/tournaments/create"
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#D4AF72] px-3.5 text-xs font-semibold text-[#101010] hover:bg-[#E5C68E]"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          Create Tournament
        </Link>
      }
    >
      {/* Flagship CoC Callout */}
      <Card className="flex flex-col justify-between gap-4 border-[#D4AF72]/40 bg-[#181612] p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <Shield className="h-6 w-6 shrink-0 text-[#D4AF72]" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-[#F5F0E8]">
              Looking for Clash of Clans Wars or 1v1 TH Brackets?
            </p>
            <p className="text-xs text-[#929292]">
              Clash of Clans has its own dedicated flagship arena with Clan Tags,
              Star + Destruction % scoring, and War Challenge Marketplace.
            </p>
          </div>
        </div>
        <Link
          href="/coc"
          className="inline-flex h-9 shrink-0 items-center rounded-md border border-[#D4AF72] px-4 text-xs font-semibold text-[#D4AF72] hover:bg-[#D4AF72] hover:text-[#101010]"
        >
          Open CoC Flagship Hub
        </Link>
      </Card>

      {/* Filters */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {GAMES.map((g) => (
            <button
              key={g.slug}
              type="button"
              onClick={() => setGameFilter(g.slug)}
              className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                gameFilter === g.slug
                  ? "border-[#D4AF72] bg-[#D4AF72] font-semibold text-[#101010]"
                  : "border-[#303030] bg-[#191919] text-[#929292] hover:text-[#F5F0E8]"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
        <div className="w-full sm:w-64">
          <Input
            aria-label="Search tournaments"
            placeholder="Search tournaments..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Trophy className="h-5 w-5" />}
          title="No Matching Tournaments"
          description="Try selecting a different game filter or create a new tournament."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((t) => (
            <Link key={t.id} href={`/tournaments/${t.id}`}>
              <Card hoverable className="flex h-full flex-col justify-between p-6">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF72]">
                      <Gamepad2 className="h-4 w-4" aria-hidden="true" />
                      {t.gameName}
                    </span>
                    <div className="flex gap-1.5">
                      <Badge variant="neutral">{t.format.toUpperCase()}</Badge>
                      <Badge
                        variant={
                          t.status === "live"
                            ? "success"
                            : t.status === "registration_open"
                            ? "gold"
                            : "neutral"
                        }
                      >
                        {t.status.replace("_", " ")}
                      </Badge>
                    </div>
                  </div>
                  <h2 className="font-display mt-3 text-xl font-semibold text-[#F5F0E8]">
                    {t.title}
                  </h2>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#929292]">
                    {t.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#303030] pt-4 text-xs text-[#929292]">
                  <span>
                    {t.registeredParticipants.length}/{t.maxParticipants} slots ·{" "}
                    {t.bracketType.replace("_", " ")}
                  </span>
                  <span className="text-[#D4AF72]">
                    Starts {formatShortDate(t.startsAt)}
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}
