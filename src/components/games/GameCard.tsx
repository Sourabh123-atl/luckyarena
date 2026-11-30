"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Crown, Gamepad2, Trophy } from "lucide-react";
import type { GameConfig } from "@/lib/types";
import { cn } from "@/lib/utils";

export function GameCard({
  game,
  tournamentCount,
  variant = "trending",
}: {
  game: GameConfig;
  tournamentCount: number;
  variant?: "trending" | "compact";
}) {
  if (variant === "compact") {
    return (
      <Link
        href={game.route}
        className="group flex flex-col overflow-hidden rounded-2xl border border-[#302D55] bg-[#1D1B3B] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#8B5CF6]/70 hover:bg-[#26234A] hover:shadow-[0_14px_32px_-14px_rgba(99,102,241,0.4)]"
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#171632]">
          <img
            src={game.bannerUrl}
            alt={`${game.name} artwork`}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1D1B3B] via-transparent to-transparent" />
          {game.isFlagship && (
            <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-[#6366F1] px-2.5 py-0.5 text-[10px] font-bold text-[#F5F5FF] uppercase">
              <Crown className="h-3 w-3" aria-hidden="true" />
              Flagship
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col justify-between p-4">
          <div>
            <h3 className="font-display text-base font-bold text-[#F5F5FF]">
              {game.name}
            </h3>
            <p className="mt-0.5 line-clamp-1 text-[11px] text-[#A5A4C4]">
              {game.modes}
            </p>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs font-medium text-[#A78BFA]">
            <span className="tabular-nums">
              {tournamentCount} {tournamentCount === 1 ? "Event" : "Events"}
            </span>
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        </div>
      </Link>
    );
  }

  return (
    <article
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-2xl border bg-[#1D1B3B] transition-all duration-200 hover:-translate-y-1 hover:bg-[#26234A]",
        game.isFlagship
          ? "border-[#6366F1]/70 shadow-[0_14px_38px_-16px_rgba(99,102,241,0.5)]"
          : "border-[#302D55] hover:border-[#8B5CF6]/70 hover:shadow-[0_14px_38px_-16px_rgba(139,92,246,0.45)]"
      )}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#171632]">
        <img
          src={game.bannerUrl}
          alt={`${game.name} hero artwork`}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1D1B3B] via-[#100F26]/30 to-transparent" />
        <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
          {game.isFlagship ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#F5F5FF] uppercase shadow-md">
              <Crown className="h-3 w-3" aria-hidden="true" />
              Flagship
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#302D55] bg-[#100F26]/85 px-2.5 py-1 text-[10px] font-semibold text-[#A78BFA]">
              <Gamepad2 className="h-3 w-3" aria-hidden="true" />
              Trending
            </span>
          )}
          <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[#302D55] bg-[#100F26]/85 px-2.5 py-1 text-[10px] font-semibold text-[#F5F5FF]">
            <Trophy className="h-3 w-3 text-[#A78BFA]" aria-hidden="true" />
            {tournamentCount} Active
          </span>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between p-5">
        <div>
          <h3 className="font-display text-xl font-bold text-[#F5F5FF]">
            {game.name}
          </h3>
          <p className="mt-1 text-xs font-medium text-[#A78BFA]">{game.tagline}</p>
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#A5A4C4]">
            {game.description}
          </p>
        </div>

        <div className="mt-5">
          <Link
            href={game.route}
            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-4 text-xs font-semibold text-[#F5F5FF] shadow-[0_6px_18px_-6px_rgba(99,102,241,0.75)] transition-all hover:from-[#5558E6] hover:to-[#7C4DFF]"
          >
            Explore {game.name}
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </article>
  );
}
