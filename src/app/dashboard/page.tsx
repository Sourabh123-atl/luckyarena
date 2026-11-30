"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Crown,
  Disc3,
  Gamepad2,
  PlusCircle,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import { InstagramIcon, YoutubeIcon } from "@/components/ui/brand-icons";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, Skeleton } from "@/components/ui/primitives";
import { formatShortDate } from "@/lib/utils";
import type {
  CocClan,
  CocTournament,
  GiveawayDrawLog,
  Tournament,
} from "@/lib/types";

interface HealthResponse {
  integrations: {
    supabase: boolean;
    youtube: boolean;
    metaInstagram: boolean;
    clashOfClans: boolean;
  };
  stats: {
    totalGiveaways: number;
    totalTournaments: number;
    totalCocTournaments: number;
    totalClans: number;
    totalParticipants: number;
    totalWinners: number;
  };
}

export default function DashboardPage() {
  const [loading, setLoading] = React.useState(true);
  const [health, setHealth] = React.useState<HealthResponse | null>(null);
  const [draws, setDraws] = React.useState<GiveawayDrawLog[]>([]);
  const [cocTournaments, setCocTournaments] = React.useState<CocTournament[]>([]);
  const [cocClans, setCocClans] = React.useState<CocClan[]>([]);
  const [tournaments, setTournaments] = React.useState<Tournament[]>([]);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/health").then((r) => r.json()),
      fetch("/api/giveaways/history").then((r) => r.json()),
      fetch("/api/coc").then((r) => r.json()),
      fetch("/api/tournaments").then((r) => r.json()),
    ])
      .then(([h, g, c, t]) => {
        setHealth(h);
        setDraws(g.draws || []);
        setCocTournaments(c.tournaments || []);
        setCocClans(c.clans || []);
        setTournaments(t.tournaments || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="Command Dashboard"
      subtitle="Overview of giveaways, Clash of Clans flagship wars, and multi-game tournaments"
      actions={
        <>
          <Link
            href="/giveaways/youtube"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#302D55] bg-[#1D1B3B] px-3.5 text-xs font-medium text-[#F5F5FF] hover:border-[#A78BFA]"
          >
            <YoutubeIcon className="h-3.5 w-3.5 text-[#A78BFA]" />
            New Giveaway
          </Link>
          <Link
            href="/tournaments/create"
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#6366F1] px-3.5 text-xs font-semibold text-[#F5F5FF] hover:bg-[#8B5CF6]"
          >
            <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Create Tournament
          </Link>
        </>
      }
    >
      {/* Overview Statistics */}
      <section aria-label="Platform statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="p-5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-3 h-8 w-16" />
              </Card>
            ))
          : [
              {
                label: "Total Giveaways",
                value: health?.stats.totalGiveaways ?? 0,
                icon: <Sparkles className="h-4 w-4 text-[#A78BFA]" />,
                sub: "Cryptographically audited draws",
              },
              {
                label: "Total Participants",
                value: (health?.stats.totalParticipants ?? 0).toLocaleString(),
                icon: <Users className="h-4 w-4 text-[#A78BFA]" />,
                sub: "Across giveaways & tournaments",
              },
              {
                label: "Active Tournaments",
                value: health?.stats.totalTournaments ?? 0,
                icon: <Trophy className="h-4 w-4 text-[#A78BFA]" />,
                sub: `${health?.stats.totalCocTournaments ?? 0} Clash of Clans · ${tournaments.length} Multi-Game`,
              },
              {
                label: "Crowned Winners",
                value: health?.stats.totalWinners ?? 0,
                icon: <Crown className="h-4 w-4 text-[#A78BFA]" />,
                sub: `${health?.stats.totalClans ?? 0} registered CoC clans`,
              },
            ].map((card) => (
              <Card key={card.label} hoverable className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium tracking-wide text-[#A5A4C4] uppercase">
                    {card.label}
                  </p>
                  {card.icon}
                </div>
                <p className="font-display mt-3 text-3xl font-semibold text-[#F5F5FF]">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-[#A5A4C4]">{card.sub}</p>
              </Card>
            ))}
      </section>

      {/* Quick Actions */}
      <section aria-label="Quick actions">
        <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
          Quick Actions
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              href: "/giveaways/youtube",
              title: "YouTube Picker",
              desc: "Fetch comments & draw winner",
              icon: <YoutubeIcon className="h-5 w-5 text-[#A78BFA]" />,
            },
            {
              href: "/giveaways/instagram",
              title: "Instagram Picker",
              desc: "Meta OAuth or CSV import",
              icon: <InstagramIcon className="h-5 w-5 text-[#A78BFA]" />,
            },
            {
              href: "/coc",
              title: "CoC Flagship Hub",
              desc: "Clan Wars & 1v1 TH brackets",
              icon: <Shield className="h-5 w-5 text-[#A78BFA]" />,
            },
            {
              href: "/tools/wheel",
              title: "Lucky Wheel",
              desc: "Instant live spin & RNG tools",
              icon: <Disc3 className="h-5 w-5 text-[#A78BFA]" />,
            },
          ].map((item) => (
            <Link key={item.href} href={item.href}>
              <Card hoverable className="flex items-center gap-4 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#302D55] bg-[#100F26]">
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F5F5FF]">
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-[#A5A4C4]">{item.desc}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Two-Column Activity & Flagship Spotlight */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Recent Giveaway Activity */}
        <Card className="min-w-0 p-5 sm:p-6 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
              Recent Giveaway Draws
            </h2>
            <Link
              href="/giveaways/history"
              className="shrink-0 text-xs font-medium text-[#A78BFA] hover:underline"
            >
              View All
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {draws.slice(0, 4).map((draw) => (
              <Link
                key={draw.id}
                href={`/winners/${draw.id}`}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#302D55] bg-[#171632] p-4 transition-colors hover:border-[#A78BFA]/50 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{draw.platform.toUpperCase()}</Badge>
                    <span className="truncate text-sm font-medium text-[#F5F5FF]">
                      {draw.giveawayTitle}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-[#A5A4C4]">
                    {draw.eligibleCount} eligible · Winner(s):{" "}
                    <span className="text-[#A78BFA]">
                      {draw.winners.map((w) => w.username).join(", ")}
                    </span>
                  </p>
                </div>
                <div className="shrink-0 sm:text-right">
                  <p className="text-[11px] text-[#A5A4C4]">
                    {formatShortDate(draw.drawnAt)}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 text-xs text-[#A78BFA]">
                    Certificate <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </Card>

        {/* Clash of Clans Flagship Quick Status */}
        <Card className="min-w-0 p-5 sm:p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
              Clash of Clans Flagship
            </h2>
            <Link
              href="/coc"
              className="text-xs font-medium text-[#A78BFA] hover:underline"
            >
              Open Hub
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {cocTournaments.slice(0, 3).map((tour) => (
              <div
                key={tour.id}
                className="rounded-lg border border-[#302D55] bg-[#171632] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge>
                    {tour.category === "clan_vs_clan" ? "Clan vs Clan" : "1v1"} ·{" "}
                    {tour.format.toUpperCase()}
                  </Badge>
                  <span className="text-[11px] text-[#A5A4C4] uppercase">
                    {tour.status.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-[#F5F5FF]">
                  {tour.title}
                </p>
                <p className="mt-1 text-xs text-[#A5A4C4]">
                  {tour.thDivisionLabel} · {tour.registeredSides.length}/
                  {tour.maxParticipants} registered
                </p>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-[#302D55] pt-4">
            <p className="text-xs font-medium text-[#A5A4C4]">
              Top Verified Clan:{" "}
              <span className="text-[#F5F5FF]">
                {cocClans[0]?.name} ({cocClans[0]?.clanTag})
              </span>
            </p>
          </div>
        </Card>
      </div>

      {/* Multi-Game Live Overview + Integration Status */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="min-w-0 p-5 sm:p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
              Multi-Game Tournaments
            </h2>
            <Link
              href="/tournaments"
              className="shrink-0 text-xs font-medium text-[#A78BFA] hover:underline"
            >
              Browse All
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {tournaments.slice(0, 4).map((t) => (
              <Link
                key={t.id}
                href={`/tournaments/${t.id}`}
                className="min-w-0 rounded-xl border border-[#302D55] bg-[#171632] p-4 transition-colors hover:border-[#A78BFA]/50"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A78BFA]">
                    <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.gameName}
                  </span>
                  <Badge variant="neutral">{t.format.toUpperCase()}</Badge>
                </div>
                <p className="mt-2 truncate text-sm font-semibold text-[#F5F5FF]">
                  {t.title}
                </p>
                <p className="mt-1 text-xs text-[#A5A4C4]">
                  {t.registeredParticipants.length}/{t.maxParticipants} teams ·{" "}
                  {t.bracketType.replace("_", " ")}
                </p>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
            API &amp; Storage Status
          </h2>
          <p className="mt-1 text-xs text-[#A5A4C4]">
            Server-side integration diagnostics (no credentials exposed).
          </p>
          <ul className="mt-4 space-y-2.5 text-xs">
            {[
              {
                name: "Supabase PostgreSQL & Auth",
                ok: Boolean(health?.integrations.supabase),
                fallback: "Local JSON Store + Demo Session",
              },
              {
                name: "YouTube Data API v3",
                ok: Boolean(health?.integrations.youtube),
                fallback: "CSV / Sample Dataset Fallback",
              },
              {
                name: "Meta Instagram OAuth",
                ok: Boolean(health?.integrations.metaInstagram),
                fallback: "CSV / Manual Entry Fallback",
              },
              {
                name: "Clash of Clans Official API",
                ok: Boolean(health?.integrations.clashOfClans),
                fallback: "Manual Clan/Player Verification",
              },
            ].map((row) => (
              <li
                key={row.name}
                className="flex items-center justify-between rounded-md border border-[#302D55] bg-[#171632] px-3 py-2.5"
              >
                <div>
                  <p className="font-medium text-[#F5F5FF]">{row.name}</p>
                  {!row.ok && (
                    <p className="text-[11px] text-[#A5A4C4]">{row.fallback}</p>
                  )}
                </div>
                <Badge variant={row.ok ? "success" : "warning"}>
                  {row.ok ? "Connected" : "Fallback Ready"}
                </Badge>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center gap-2 text-[11px] text-[#A5A4C4]">
            <Award className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
            <span>
              <Swords className="mr-1 inline h-3 w-3 text-[#A78BFA]" />
              Free-to-enter CoC compliance active.
            </span>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
