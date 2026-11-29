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
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#303030] bg-[#191919] px-3.5 text-xs font-medium text-[#F5F0E8] hover:border-[#D4AF72]"
          >
            <YoutubeIcon className="h-3.5 w-3.5 text-[#D4AF72]" />
            New Giveaway
          </Link>
          <Link
            href="/tournaments/create"
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#D4AF72] px-3.5 text-xs font-semibold text-[#101010] hover:bg-[#E5C68E]"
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
                icon: <Sparkles className="h-4 w-4 text-[#D4AF72]" />,
                sub: "Cryptographically audited draws",
              },
              {
                label: "Total Participants",
                value: (health?.stats.totalParticipants ?? 0).toLocaleString(),
                icon: <Users className="h-4 w-4 text-[#D4AF72]" />,
                sub: "Across giveaways & tournaments",
              },
              {
                label: "Active Tournaments",
                value: health?.stats.totalTournaments ?? 0,
                icon: <Trophy className="h-4 w-4 text-[#D4AF72]" />,
                sub: `${health?.stats.totalCocTournaments ?? 0} Clash of Clans · ${tournaments.length} Multi-Game`,
              },
              {
                label: "Crowned Winners",
                value: health?.stats.totalWinners ?? 0,
                icon: <Crown className="h-4 w-4 text-[#D4AF72]" />,
                sub: `${health?.stats.totalClans ?? 0} registered CoC clans`,
              },
            ].map((card) => (
              <Card key={card.label} hoverable className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium tracking-wide text-[#929292] uppercase">
                    {card.label}
                  </p>
                  {card.icon}
                </div>
                <p className="font-display mt-3 text-3xl font-semibold text-[#F5F0E8]">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-[#929292]">{card.sub}</p>
              </Card>
            ))}
      </section>

      {/* Quick Actions */}
      <section aria-label="Quick actions">
        <h2 className="font-display text-lg font-semibold text-[#F5F0E8]">
          Quick Actions
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              href: "/giveaways/youtube",
              title: "YouTube Picker",
              desc: "Fetch comments & draw winner",
              icon: <YoutubeIcon className="h-5 w-5 text-[#D4AF72]" />,
            },
            {
              href: "/giveaways/instagram",
              title: "Instagram Picker",
              desc: "Meta OAuth or CSV import",
              icon: <InstagramIcon className="h-5 w-5 text-[#D4AF72]" />,
            },
            {
              href: "/coc",
              title: "CoC Flagship Hub",
              desc: "Clan Wars & 1v1 TH brackets",
              icon: <Shield className="h-5 w-5 text-[#D4AF72]" />,
            },
            {
              href: "/tools/wheel",
              title: "Lucky Wheel",
              desc: "Instant live spin & RNG tools",
              icon: <Disc3 className="h-5 w-5 text-[#D4AF72]" />,
            },
          ].map((item) => (
            <Link key={item.href} href={item.href}>
              <Card hoverable className="flex items-center gap-4 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#303030] bg-[#101010]">
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F5F0E8]">
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-[#929292]">{item.desc}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Two-Column Activity & Flagship Spotlight */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Recent Giveaway Activity */}
        <Card className="p-6 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#F5F0E8]">
              Recent Giveaway Draws
            </h2>
            <Link
              href="/giveaways/history"
              className="text-xs font-medium text-[#D4AF72] hover:underline"
            >
              View All
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {draws.slice(0, 4).map((draw) => (
              <Link
                key={draw.id}
                href={`/winners/${draw.id}`}
                className="flex items-center justify-between gap-4 rounded-lg border border-[#303030] bg-[#141414] p-4 transition-colors hover:border-[#D4AF72]/50"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge>{draw.platform.toUpperCase()}</Badge>
                    <span className="truncate text-sm font-medium text-[#F5F0E8]">
                      {draw.giveawayTitle}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#929292]">
                    {draw.eligibleCount} eligible · Winner(s):{" "}
                    <span className="text-[#D4AF72]">
                      {draw.winners.map((w) => w.username).join(", ")}
                    </span>
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[11px] text-[#929292]">
                    {formatShortDate(draw.drawnAt)}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 text-xs text-[#D4AF72]">
                    Certificate <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </Card>

        {/* Clash of Clans Flagship Quick Status */}
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#F5F0E8]">
              Clash of Clans Flagship
            </h2>
            <Link
              href="/coc"
              className="text-xs font-medium text-[#D4AF72] hover:underline"
            >
              Open Hub
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {cocTournaments.slice(0, 3).map((tour) => (
              <div
                key={tour.id}
                className="rounded-lg border border-[#303030] bg-[#141414] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge>
                    {tour.category === "clan_vs_clan" ? "Clan vs Clan" : "1v1"} ·{" "}
                    {tour.format.toUpperCase()}
                  </Badge>
                  <span className="text-[11px] text-[#929292] uppercase">
                    {tour.status.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-[#F5F0E8]">
                  {tour.title}
                </p>
                <p className="mt-1 text-xs text-[#929292]">
                  {tour.thDivisionLabel} · {tour.registeredSides.length}/
                  {tour.maxParticipants} registered
                </p>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-[#303030] pt-4">
            <p className="text-xs font-medium text-[#929292]">
              Top Verified Clan:{" "}
              <span className="text-[#F5F0E8]">
                {cocClans[0]?.name} ({cocClans[0]?.clanTag})
              </span>
            </p>
          </div>
        </Card>
      </div>

      {/* Multi-Game Live Overview + Integration Status */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#F5F0E8]">
              Multi-Game Tournaments
            </h2>
            <Link
              href="/tournaments"
              className="text-xs font-medium text-[#D4AF72] hover:underline"
            >
              Browse All
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {tournaments.slice(0, 4).map((t) => (
              <Link
                key={t.id}
                href={`/tournaments/${t.id}`}
                className="rounded-lg border border-[#303030] bg-[#141414] p-4 transition-colors hover:border-[#D4AF72]/50"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF72]">
                    <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.gameName}
                  </span>
                  <Badge variant="neutral">{t.format.toUpperCase()}</Badge>
                </div>
                <p className="mt-2 truncate text-sm font-semibold text-[#F5F0E8]">
                  {t.title}
                </p>
                <p className="mt-1 text-xs text-[#929292]">
                  {t.registeredParticipants.length}/{t.maxParticipants} teams ·{" "}
                  {t.bracketType.replace("_", " ")}
                </p>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-lg font-semibold text-[#F5F0E8]">
            API &amp; Storage Status
          </h2>
          <p className="mt-1 text-xs text-[#929292]">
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
                className="flex items-center justify-between rounded-md border border-[#303030] bg-[#141414] px-3 py-2.5"
              >
                <div>
                  <p className="font-medium text-[#F5F0E8]">{row.name}</p>
                  {!row.ok && (
                    <p className="text-[11px] text-[#929292]">{row.fallback}</p>
                  )}
                </div>
                <Badge variant={row.ok ? "success" : "warning"}>
                  {row.ok ? "Connected" : "Fallback Ready"}
                </Badge>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center gap-2 text-[11px] text-[#929292]">
            <Award className="h-3.5 w-3.5 text-[#D4AF72]" aria-hidden="true" />
            <span>
              <Swords className="mr-1 inline h-3 w-3 text-[#D4AF72]" />
              Free-to-enter CoC compliance active.
            </span>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
