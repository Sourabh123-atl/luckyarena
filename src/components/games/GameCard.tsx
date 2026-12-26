"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Crown, Download, Gamepad2, Trophy } from "lucide-react";
import type { GameConfig } from "@/lib/types";
import { cn } from "@/lib/utils";

export function GameCard({
  game,
  tournamentCount,
  variant = "trending",
  showDownload = true,
}: {
  game: GameConfig;
  tournamentCount: number;
  variant?: "trending" | "compact";
  showDownload?: boolean;
}) {
  const downloadFilename = `luckyarena-${game.slug}-banner.jpg`;

  if (variant === "compact") {
    return (
      <div className="group flex flex-col overflow-hidden rounded-2xl border border-[#232D4B] bg-[#111827] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#00E5FF]/70 hover:bg-[#192238] hover:shadow-[0_14px_34px_-14px_rgba(0,229,255,0.42)]">
        <Link href={game.route} className="relative aspect-[16/10] w-full overflow-hidden bg-[#0D111C]">
          <img
            src={game.bannerUrl}
            alt={`${game.name} artwork`}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111827] via-transparent to-transparent" />
          {game.isFlagship && (
            <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#FF3CAC] px-2.5 py-0.5 text-[10px] font-bold text-[#F8FAFC] uppercase">
              <Crown className="h-3 w-3" aria-hidden="true" />
              Flagship
            </span>
          )}
        </Link>
        <div className="flex flex-1 flex-col justify-between p-4">
          <Link href={game.route} className="block">
            <h3 className="font-display text-base font-bold text-[#F8FAFC]">
              {game.name}
            </h3>
            <p className="mt-0.5 line-clamp-1 text-[11px] text-[#A5AEC8]">
              {game.modes}
            </p>
          </Link>
          <div className="mt-3 flex items-center justify-between gap-2 text-xs font-medium text-[#00E5FF]">
            <Link href={game.route} className="inline-flex items-center gap-1 hover:underline">
              <span className="tabular-nums">
                {tournamentCount} {tournamentCount === 1 ? "Event" : "Events"}
              </span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            {showDownload && (
              <a
                href={game.bannerUrl}
                download={downloadFilename}
                title={`Download ${game.name} banner`}
                aria-label={`Download ${game.name} banner image`}
                className="inline-flex items-center gap-1 rounded-lg border border-[#232D4B] bg-[#0D111C] px-2 py-1 text-[10px] font-semibold text-[#F8FAFC] hover:border-[#00E5FF] hover:text-[#00E5FF]"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                Save
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <article
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-2xl border bg-[#111827] transition-all duration-200 hover:-translate-y-1 hover:bg-[#192238]",
        game.isFlagship
          ? "border-[#8B5CF6]/75 shadow-[0_14px_40px_-14px_rgba(139,92,246,0.55)]"
          : "border-[#232D4B] hover:border-[#00E5FF]/70 hover:shadow-[0_14px_40px_-14px_rgba(0,229,255,0.42)]"
      )}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0D111C]">
        <img
          src={game.bannerUrl}
          alt={`${game.name} hero artwork`}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111827] via-[#080A12]/25 to-transparent" />
        <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
          {game.isFlagship ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#FF3CAC] px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#F8FAFC] uppercase shadow-md">
              <Crown className="h-3 w-3" aria-hidden="true" />
              Flagship
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#232D4B] bg-[#080A12]/85 px-2.5 py-1 text-[10px] font-semibold text-[#00E5FF]">
              <Gamepad2 className="h-3 w-3" aria-hidden="true" />
              Trending
            </span>
          )}
          <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[#232D4B] bg-[#080A12]/85 px-2.5 py-1 text-[10px] font-semibold text-[#F8FAFC]">
            <Trophy className="h-3 w-3 text-[#FF3CAC]" aria-hidden="true" />
            {tournamentCount} Active
          </span>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between p-5">
        <div>
          <h3 className="font-display text-xl font-bold text-[#F8FAFC]">
            {game.name}
          </h3>
          <p className="mt-1 font-ui text-xs font-semibold tracking-wide text-[#00E5FF] uppercase">
            {game.tagline}
          </p>
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#A5AEC8]">
            {game.description}
          </p>
        </div>

        <div className="mt-5 flex items-center gap-2">
          <Link
            href={game.route}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#FF3CAC] px-4 font-ui text-xs font-bold tracking-wide text-[#F8FAFC] shadow-[0_8px_22px_-6px_rgba(255,60,172,0.6)] transition-all hover:brightness-110"
          >
            Explore {game.name}
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          {showDownload && (
            <a
              href={game.bannerUrl}
              download={downloadFilename}
              title={`Download ${game.name} Banner HD`}
              aria-label={`Download ${game.name} banner image`}
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#232D4B] bg-[#0D111C] px-3 font-ui text-xs font-semibold text-[#00E5FF] transition-colors hover:border-[#00E5FF] hover:bg-[#192238]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Image</span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
