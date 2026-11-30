"use client";

import React from "react";
import Link from "next/link";
import { Calendar, Crown, Gamepad2, Shield, Trophy, Users } from "lucide-react";
import { Badge } from "@/components/ui/primitives";
import { formatShortDate } from "@/lib/utils";
import type { CocTournament, Tournament } from "@/lib/types";

interface TournamentCardProps {
  tournament: Tournament;
  bannerUrl: string;
  onQuickRegister?: (tournament: Tournament) => void;
}

export function TournamentCard({
  tournament,
  bannerUrl,
  onQuickRegister,
}: TournamentCardProps) {
  const statusBadge =
    tournament.status === "live"
      ? { label: "Live Now", variant: "success" as const }
      : tournament.status === "registration_open"
      ? { label: "Registration Open", variant: "primary" as const }
      : tournament.status === "completed"
      ? { label: "Completed", variant: "neutral" as const }
      : { label: "Upcoming", variant: "warning" as const };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#302D55] bg-[#1D1B3B] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#8B5CF6]/70 hover:bg-[#26234A] hover:shadow-[0_18px_40px_-16px_rgba(99,102,241,0.45)]">
      {/* Game Artwork Banner */}
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#171632]">
        <img
          src={bannerUrl}
          alt={`${tournament.gameName} tournament banner`}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1D1B3B] via-[#100F26]/35 to-transparent" />
        <div className="absolute top-3 right-3 left-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#302D55] bg-[#100F26]/85 px-2.5 py-1 text-[11px] font-semibold text-[#F5F5FF] backdrop-blur-xs">
            <Gamepad2 className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
            {tournament.gameName}
          </span>
          <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
        </div>
      </div>

      {/* Content */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#A5A4C4]">
            <span className="rounded-md border border-[#302D55] bg-[#171632] px-2 py-0.5 font-semibold text-[#A78BFA] uppercase">
              {tournament.format.replace("_", " ")}
            </span>
            <span className="rounded-md border border-[#302D55] bg-[#171632] px-2 py-0.5 capitalize">
              {tournament.bracketType.replace("_", " ")}
            </span>
          </div>

          <h3 className="font-display mt-3 line-clamp-2 text-lg font-bold text-[#F5F5FF] sm:text-xl">
            {tournament.title}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#A5A4C4]">
            {tournament.description}
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-[#302D55] bg-[#171632] p-3 text-xs">
            <div className="min-w-0">
              <dt className="flex items-center gap-1 text-[10px] text-[#A5A4C4] uppercase">
                <Users className="h-3 w-3 text-[#6366F1]" aria-hidden="true" />
                Participants
              </dt>
              <dd className="tabular-nums mt-0.5 font-semibold text-[#F5F5FF]">
                {tournament.registeredParticipants.length} / {tournament.maxParticipants}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="flex items-center gap-1 text-[10px] text-[#A5A4C4] uppercase">
                <Calendar className="h-3 w-3 text-[#8B5CF6]" aria-hidden="true" />
                Start Date
              </dt>
              <dd className="tabular-nums mt-0.5 truncate font-semibold text-[#F5F5FF]">
                {formatShortDate(tournament.startsAt)}
              </dd>
            </div>
            <div className="col-span-2 min-w-0 border-t border-[#302D55] pt-2">
              <dt className="flex items-center gap-1 text-[10px] text-[#A5A4C4] uppercase">
                <Trophy className="h-3 w-3 text-[#A78BFA]" aria-hidden="true" />
                Prize &amp; Honors
              </dt>
              <dd className="mt-0.5 truncate font-medium text-[#A78BFA]">
                {tournament.prizeInfo}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <Link
            href={`/tournaments/${tournament.id}`}
            className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl border border-[#302D55] bg-[#171632] px-4 text-xs font-semibold text-[#F5F5FF] transition-colors hover:border-[#6366F1] hover:bg-[#26234A]"
          >
            View Details
          </Link>
          {onQuickRegister ? (
            <button
              type="button"
              onClick={() => onQuickRegister(tournament)}
              className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-4 text-xs font-semibold text-[#F5F5FF] shadow-[0_6px_18px_-6px_rgba(99,102,241,0.75)] transition-all hover:from-[#5558E6] hover:to-[#7C4DFF]"
            >
              Register
            </button>
          ) : (
            <Link
              href={`/tournaments/${tournament.id}`}
              className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-4 text-xs font-semibold text-[#F5F5FF] shadow-[0_6px_18px_-6px_rgba(99,102,241,0.75)] transition-all hover:from-[#5558E6] hover:to-[#7C4DFF]"
            >
              Register
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function CocTournamentFeatureCard({
  tournament,
  bannerUrl,
}: {
  tournament: CocTournament;
  bannerUrl: string;
}) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#6366F1]/45 bg-[#1D1B3B] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#8B5CF6] hover:bg-[#26234A] hover:shadow-[0_18px_42px_-16px_rgba(139,92,246,0.45)]">
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#171632]">
        <img
          src={bannerUrl}
          alt={`Clash of Clans ${tournament.title}`}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1D1B3B] via-[#100F26]/35 to-transparent" />
        <div className="absolute top-3 right-3 left-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6366F1]/50 bg-[#100F26]/85 px-2.5 py-1 text-[11px] font-semibold text-[#F5F5FF]">
            <Shield className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
            Clash of Clans · Flagship
          </span>
          <Badge variant={tournament.status === "live" ? "success" : "primary"}>
            {tournament.status.replace("_", " ")}
          </Badge>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-md border border-[#302D55] bg-[#171632] px-2 py-0.5 font-semibold text-[#A78BFA] uppercase">
              {tournament.format.replace("_", " ")}
            </span>
            <span className="rounded-md border border-[#302D55] bg-[#171632] px-2 py-0.5 text-[#F5F5FF]">
              {tournament.thDivisionLabel}
            </span>
            <Badge variant="success">Free Entry</Badge>
          </div>
          <h3 className="font-display mt-3 line-clamp-2 text-lg font-bold text-[#F5F5FF] sm:text-xl">
            {tournament.title}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#A5A4C4]">
            {tournament.description}
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-[#302D55] bg-[#171632] p-3 text-xs">
            <div>
              <dt className="text-[10px] text-[#A5A4C4] uppercase">Registered</dt>
              <dd className="tabular-nums mt-0.5 font-semibold text-[#F5F5FF]">
                {tournament.registeredSides.length} / {tournament.maxParticipants} sides
              </dd>
            </div>
            <div>
              <dt className="text-[10px] text-[#A5A4C4] uppercase">Format</dt>
              <dd className="mt-0.5 truncate font-semibold text-[#F5F5FF] capitalize">
                {tournament.category === "clan_vs_clan" ? "Clan vs Clan" : "Individual 1v1"}
              </dd>
            </div>
            <div className="col-span-2 border-t border-[#302D55] pt-2">
              <dt className="flex items-center gap-1 text-[10px] text-[#A5A4C4] uppercase">
                <Crown className="h-3 w-3 text-[#A78BFA]" aria-hidden="true" />
                Sponsor Honors
              </dt>
              <dd className="mt-0.5 truncate font-medium text-[#A78BFA]">
                {tournament.sponsorPrizeSummary}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-4 flex gap-2.5">
          <Link
            href={`/coc?tab=${tournament.category === "clan_vs_clan" ? "cvc" : "1v1"}`}
            className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-4 text-xs font-semibold text-[#F5F5FF] shadow-[0_6px_18px_-6px_rgba(99,102,241,0.75)] hover:from-[#5558E6] hover:to-[#7C4DFF]"
          >
            View Tournament
          </Link>
        </div>
      </div>
    </article>
  );
}
