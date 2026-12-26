"use client";

import React from "react";
import Link from "next/link";
import { Download, Image as ImageIcon, PlusCircle, Sparkles } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { GameCard } from "@/components/games/GameCard";
import { Badge, Card } from "@/components/ui/primitives";
import { DEFAULT_GAMES } from "@/lib/games";
import type { CocTournament, GameConfig, Tournament } from "@/lib/types";

export default function AllGamesPage() {
  const [games, setGames] = React.useState<GameConfig[]>(DEFAULT_GAMES);
  const [tournaments, setTournaments] = React.useState<Tournament[]>([]);
  const [cocTournaments, setCocTournaments] = React.useState<CocTournament[]>([]);
  const [filter, setFilter] = React.useState<"all" | "trending">("all");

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

  const visibleGames =
    filter === "trending" ? games.filter((g) => g.isTrending) : games;

  return (
    <div className="flex min-h-dvh flex-col bg-[#080A12] text-[#F8FAFC]">
      <Navbar />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 space-y-10 px-4 py-10 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge variant="primary">
              <Sparkles className="h-3 w-3 text-[#00E5FF]" />
              Trending Games &amp; Banners
            </Badge>
            <h1 className="font-display mt-3 text-3xl font-bold text-[#F8FAFC] sm:text-4xl">
              Supported Gaming Arenas
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#A5AEC8]">
              Compete across Clash of Clans, BGMI, Free Fire, Valorant, COD Mobile,
              Minecraft, Roblox, Genshin Impact, Brawl Stars &amp; more — plus download
              HD esports banners directly from any card.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                filter === "all"
                  ? "border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]"
                  : "border-[#232D4B] bg-[#111827] text-[#A5AEC8]"
              }`}
            >
              All Games ({games.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("trending")}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                filter === "trending"
                  ? "border-[#FF3CAC] bg-[#FF3CAC]/15 text-[#FF3CAC]"
                  : "border-[#232D4B] bg-[#111827] text-[#A5AEC8]"
              }`}
            >
              Trending Pack
            </button>
            <Link
              href="/tournaments/create"
              className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#FF3CAC] px-4 text-xs font-bold text-[#F8FAFC]"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Host Custom Game
            </Link>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleGames.map((g) => (
            <GameCard
              key={g.slug}
              game={g}
              tournamentCount={countForGame(g.slug)}
              showDownload
            />
          ))}
        </div>

        {/* Dedicated Downloadable Trending Banners Showcase */}
        <Card className="border-[#232D4B] bg-gradient-to-br from-[#0D111C] via-[#111827] to-[#192238] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F8FAFC]">
                <ImageIcon className="h-5 w-5 text-[#00E5FF]" />
                Downloadable Esports Game Banners Pack
              </h2>
              <p className="mt-1 text-xs text-[#A5AEC8]">
                1-click HD image download for your tournament thumbnails, giveaways, Discord announcements, and stream overlays.
              </p>
            </div>
            <Badge variant="neutral">{games.length} HD Artworks Ready</Badge>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {games.map((g) => (
              <div
                key={`dl-${g.slug}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#232D4B] bg-[#080A12] p-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <img
                    src={g.bannerUrl}
                    alt={g.name}
                    className="h-10 w-16 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#F8FAFC]">
                      {g.name}
                    </p>
                    <p className="truncate text-[10px] text-[#A5AEC8]">
                      JPG · 16:9 HD
                    </p>
                  </div>
                </div>
                <a
                  href={g.bannerUrl}
                  download={`luckyarena-${g.slug}-banner.jpg`}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#00E5FF]/40 bg-[#00E5FF]/10 px-2.5 text-[11px] font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/20"
                >
                  <Download className="h-3 w-3" />
                  Save
                </a>
              </div>
            ))}
          </div>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
