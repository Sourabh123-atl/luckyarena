"use client";

import React from "react";
import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { GameCard } from "@/components/games/GameCard";
import { DEFAULT_GAMES } from "@/lib/games";
import type { CocTournament, GameConfig, Tournament } from "@/lib/types";

export default function AllGamesPage() {
  const [games, setGames] = React.useState<GameConfig[]>(DEFAULT_GAMES);
  const [tournaments, setTournaments] = React.useState<Tournament[]>([]);
  const [cocTournaments, setCocTournaments] = React.useState<CocTournament[]>([]);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/assets").then((r) => r.json()).catch(() => null),
      fetch("/api/tournaments").then((r) => r.json()).catch(() => null),
      fetch("/api/coc").then((r) => r.json()).catch(() => null),
    ]).then(([assetData, tourData, cocData]) => {
      if (Array.isArray(assetData?.games)) setGames(assetData.games);
      if (tourData?.tournaments) setTournaments(tourData.tournaments);
      if (cocData?.tournaments) setCocTournaments(cocData.tournaments);
    });
  }, []);

  const countForGame = (slug: string) => {
    if (slug === "clash-of-clans") return Math.max(cocTournaments.length, 3);
    return tournaments.filter((t) => t.gameSlug === slug).length;
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#100F26] text-[#F5F5FF]">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold tracking-[0.2em] text-[#A78BFA] uppercase">
              Game Directory
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold text-[#F5F5FF] sm:text-4xl">
              Supported Gaming Arenas
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#A5A4C4]">
              Explore dedicated arenas for Clash of Clans, Brawl Stars, Hay Day,
              and Clash Royale, or jump into BGMI, Free Fire, Valorant, Minecraft,
              and custom community tournaments.
            </p>
          </div>
          <Link
            href="/tournaments/create"
            className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-4 text-xs font-semibold text-[#F5F5FF]"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            Host Custom Game
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((g) => (
            <GameCard
              key={g.slug}
              game={g}
              tournamentCount={countForGame(g.slug)}
            />
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
