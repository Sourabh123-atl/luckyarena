"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Bell,
  Crown,
  Disc3,
  ExternalLink,
  Gamepad2,
  PlusCircle,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { DiscordIcon, InstagramIcon, YoutubeIcon } from "@/components/ui/brand-icons";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, Skeleton } from "@/components/ui/primitives";
import { formatShortDate } from "@/lib/utils";
import type {
  AuditLogEntry,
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
    discordBot?: boolean;
    discordOAuth?: boolean;
    discordWebhook?: boolean;
  };
  stats: {
    totalGiveaways: number;
    totalTournaments: number;
    totalCocTournaments: number;
    totalClans: number;
    totalParticipants: number;
    totalWinners: number;
    totalUsers?: number;
  };
}

interface GamingFeedResponse {
  summary: {
    totalUsers: number;
    activeUsers: number;
    totalTournaments: number;
    liveTournaments: number;
    upcomingTournaments: number;
    completedTournaments: number;
    totalGiveaways: number;
    activeCampaigns: number;
    totalTeams: number;
    totalClans: number;
    totalParticipants: number;
  };
  activitySeries: Array<{
    day: string;
    giveaways: number;
    participants: number;
    matches: number;
  }>;
  recentActivities: AuditLogEntry[];
  publicGamesFeed: {
    available: boolean;
    source: string;
    items: Array<{
      id: number;
      title: string;
      thumbnail: string;
      short_description: string;
      game_url: string;
      genre: string;
      platform: string;
    }>;
  };
}

interface NotificationBrief {
  id: string;
  category: string;
  title: string;
  message: string;
  href?: string;
  createdAt: string;
}

export default function DashboardPage() {
  const [loading, setLoading] = React.useState(true);
  const [health, setHealth] = React.useState<HealthResponse | null>(null);
  const [feed, setFeed] = React.useState<GamingFeedResponse | null>(null);
  const [notifications, setNotifications] = React.useState<NotificationBrief[]>([]);
  const [draws, setDraws] = React.useState<GiveawayDrawLog[]>([]);
  const [cocTournaments, setCocTournaments] = React.useState<CocTournament[]>([]);
  const [cocClans, setCocClans] = React.useState<CocClan[]>([]);
  const [tournaments, setTournaments] = React.useState<Tournament[]>([]);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/health").then((r) => r.json()).catch(() => null),
      fetch("/api/gaming/feed").then((r) => r.json()).catch(() => null),
      fetch("/api/notifications").then((r) => r.json()).catch(() => null),
      fetch("/api/giveaways/history").then((r) => r.json()).catch(() => null),
      fetch("/api/coc").then((r) => r.json()).catch(() => null),
      fetch("/api/tournaments").then((r) => r.json()).catch(() => null),
    ])
      .then(([h, f, n, g, c, t]) => {
        if (h) setHealth(h);
        if (f?.summary) setFeed(f);
        if (n?.notifications) setNotifications(n.notifications);
        setDraws(g?.draws || []);
        setCocTournaments(c?.tournaments || []);
        setCocClans(c?.clans || []);
        setTournaments(t?.tournaments || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const series = feed?.activitySeries || [
    { day: "Mon", giveaways: 0, participants: 0, matches: 0 },
    { day: "Tue", giveaways: 0, participants: 0, matches: 0 },
    { day: "Wed", giveaways: 0, participants: 0, matches: 0 },
    { day: "Thu", giveaways: 0, participants: 0, matches: 0 },
    { day: "Fri", giveaways: 0, participants: 0, matches: 0 },
    { day: "Sat", giveaways: 0, participants: 0, matches: 0 },
    { day: "Sun", giveaways: 0, participants: 0, matches: 0 },
  ];
  const maxBarVal = Math.max(
    1,
    ...series.map((s) => Math.max(s.participants, s.giveaways * 20 + s.matches * 10))
  );

  const totalT = feed?.summary.totalTournaments ?? health?.stats.totalTournaments ?? 0;
  const liveT = feed?.summary.liveTournaments ?? 0;
  const upcomingT = feed?.summary.upcomingTournaments ?? 0;
  const completedT = feed?.summary.completedTournaments ?? 0;

  return (
    <AppShell
      title="Esports Command Center"
      subtitle="Live platform analytics, active tournaments, Discord giveaways, and real-time notifications"
      actions={
        <>
          <Link
            href="/giveaways/discord"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#232D4B] bg-[#111827] px-3.5 text-xs font-semibold text-[#00E5FF] hover:border-[#00E5FF]"
          >
            <DiscordIcon className="h-3.5 w-3.5" />
            Discord Hub
          </Link>
          <Link
            href="/giveaways/youtube"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#232D4B] bg-[#111827] px-3.5 text-xs font-semibold text-[#F8FAFC] hover:border-[#8B5CF6]"
          >
            <YoutubeIcon className="h-3.5 w-3.5 text-[#FF3CAC]" />
            New Giveaway
          </Link>
          <Link
            href="/tournaments/create"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#FF3CAC] px-3.5 text-xs font-bold text-[#F8FAFC]"
          >
            <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Create Tournament
          </Link>
        </>
      }
    >
      {/* Top KPI Cards */}
      <section aria-label="Platform statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {loading
          ? Array.from({ length: 5 }).map((_, i) => (
              <Card key={i} className="p-5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-3 h-8 w-16" />
              </Card>
            ))
          : [
              {
                label: "Registered Users",
                value: feed?.summary.totalUsers ?? health?.stats.totalUsers ?? 0,
                icon: <Users className="h-4 w-4 text-[#00E5FF]" />,
                sub: `${feed?.summary.activeUsers ?? 0} active accounts`,
                accent: "from-[#00E5FF]/15",
              },
              {
                label: "Tournaments",
                value: totalT,
                icon: <Trophy className="h-4 w-4 text-[#8B5CF6]" />,
                sub: `${liveT} Live · ${upcomingT} Open · ${completedT} Done`,
                accent: "from-[#8B5CF6]/15",
              },
              {
                label: "Giveaway Draws",
                value: health?.stats.totalGiveaways ?? 0,
                icon: <Sparkles className="h-4 w-4 text-[#FF3CAC]" />,
                sub: `${feed?.summary.activeCampaigns ?? 0} active verified campaigns`,
                accent: "from-[#FF3CAC]/15",
              },
              {
                label: "Participants",
                value: (health?.stats.totalParticipants ?? 0).toLocaleString(),
                icon: <Activity className="h-4 w-4 text-[#00E5FF]" />,
                sub: "Giveaways & arena brackets",
                accent: "from-[#00E5FF]/15",
              },
              {
                label: "Crowned Winners",
                value: health?.stats.totalWinners ?? 0,
                icon: <Crown className="h-4 w-4 text-[#FF3CAC]" />,
                sub: `${health?.stats.totalClans ?? 0} CoC Clans · ${feed?.summary.totalTeams ?? 0} Squads`,
                accent: "from-[#FF3CAC]/15",
              },
            ].map((card) => (
              <Card
                key={card.label}
                hoverable
                className={`bg-gradient-to-br ${card.accent} to-[#111827] p-5`}
              >
                <div className="flex items-center justify-between">
                  <p className="font-ui text-xs font-bold tracking-wider text-[#A5AEC8] uppercase">
                    {card.label}
                  </p>
                  {card.icon}
                </div>
                <p className="font-display mt-3 text-3xl font-bold tabular-nums text-[#F8FAFC]">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-[#A5AEC8]">{card.sub}</p>
              </Card>
            ))}
      </section>

      {/* Analytics Row: Weekday Telemetry Bar Chart + Tournament Lifecycle Split */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 sm:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
                Arena Activity &amp; Participation Telemetry
              </h2>
              <p className="text-xs text-[#A5AEC8]">
                Aggregated from verified giveaway draws and tournament timestamps by weekday
              </p>
            </div>
            <Badge variant="primary">Live Metrics</Badge>
          </div>

          <div
            className="mt-5 grid grid-cols-7 items-end gap-2.5 rounded-xl border border-[#232D4B] bg-[#080A12] p-4"
            aria-label="Weekly participant activity chart"
          >
            {series.map((s) => {
              const score = Math.max(s.participants, s.giveaways * 20 + s.matches * 10);
              const pct = Math.max(12, Math.round((score / maxBarVal) * 100));
              return (
                <div key={s.day} className="flex flex-col items-center gap-2">
                  <span className="tabular-nums text-[10px] font-semibold text-[#00E5FF]">
                    {s.participants}
                  </span>
                  <div className="flex h-32 w-full max-w-[38px] items-end rounded-lg bg-[#111827] p-1">
                    <div
                      className="w-full rounded-md bg-gradient-to-t from-[#8B5CF6] via-[#00E5FF] to-[#FF3CAC] transition-all duration-500"
                      style={{ height: `${pct}%` }}
                      title={`${s.day}: ${s.participants} participants, ${s.giveaways} draws, ${s.matches} matches`}
                    />
                  </div>
                  <span className="font-ui text-xs font-bold text-[#A5AEC8]">
                    {s.day}
                  </span>
                </div>
              );
            })}
          </div>

          <dl className="mt-4 grid grid-cols-3 gap-3 text-xs">
            <div className="rounded-lg border border-[#232D4B] bg-[#080A12] px-3 py-2">
              <dt className="text-[#A5AEC8]">Live Tournaments</dt>
              <dd className="font-display mt-0.5 text-base font-bold text-[#00E5FF]">
                {liveT}
              </dd>
            </div>
            <div className="rounded-lg border border-[#232D4B] bg-[#080A12] px-3 py-2">
              <dt className="text-[#A5AEC8]">Upcoming / Open</dt>
              <dd className="font-display mt-0.5 text-base font-bold text-[#8B5CF6]">
                {upcomingT}
              </dd>
            </div>
            <div className="rounded-lg border border-[#232D4B] bg-[#080A12] px-3 py-2">
              <dt className="text-[#A5AEC8]">Completed</dt>
              <dd className="font-display mt-0.5 text-base font-bold text-[#FF3CAC]">
                {completedT}
              </dd>
            </div>
          </dl>
        </Card>

        {/* Notifications & Recent Alerts */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F8FAFC]">
              <Bell className="h-4 w-4 text-[#FF3CAC]" />
              Live Alerts
            </h2>
            <Badge variant="neutral">{notifications.length}</Badge>
          </div>
          <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto pr-1">
            {notifications.slice(0, 5).map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-[#232D4B] bg-[#080A12] p-3 text-xs"
              >
                <p className="font-semibold text-[#F8FAFC]">{n.title}</p>
                <p className="mt-1 line-clamp-2 text-[11px] text-[#A5AEC8]">
                  {n.message}
                </p>
                <div className="mt-2 flex items-center justify-between text-[10px] text-[#A5AEC8]">
                  <span>{formatShortDate(n.createdAt)}</span>
                  {n.href && (
                    <Link href={n.href} className="font-semibold text-[#00E5FF] hover:underline">
                      Open →
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Quick Actions */}
      <section aria-label="Quick actions">
        <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
          Quick Launchpad
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              href: "/giveaways/discord",
              title: "Discord Hub",
              desc: "Guess Number & Bot Draws",
              icon: <DiscordIcon className="h-5 w-5 text-indigo-300" />,
            },
            {
              href: "/giveaways/youtube",
              title: "YouTube Picker",
              desc: "Live API comments & winner",
              icon: <YoutubeIcon className="h-5 w-5 text-red-400" />,
            },
            {
              href: "/giveaways/instagram",
              title: "Instagram Picker",
              desc: "OAuth or 2-Col CSV",
              icon: <InstagramIcon className="h-5 w-5 text-[#FF3CAC]" />,
            },
            {
              href: "/coc",
              title: "CoC Flagship Hub",
              desc: "Clan Wars & 1v1 TH brackets",
              icon: <Shield className="h-5 w-5 text-[#8B5CF6]" />,
            },
            {
              href: "/games",
              title: "Game Banners",
              desc: "Download HD trending art",
              icon: <Disc3 className="h-5 w-5 text-[#00E5FF]" />,
            },
          ].map((item) => (
            <Link key={item.href} href={item.href}>
              <Card hoverable className="flex items-center gap-3.5 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#232D4B] bg-[#080A12]">
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <p className="font-ui text-sm font-bold text-[#F8FAFC]">
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-[#A5AEC8]">{item.desc}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Two-Column Activity & Flagship Spotlight */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="min-w-0 p-5 sm:p-6 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
              Recent Giveaway Draws
            </h2>
            <Link
              href="/giveaways/history"
              className="shrink-0 text-xs font-semibold text-[#00E5FF] hover:underline"
            >
              View All
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {draws.slice(0, 4).map((draw) => (
              <Link
                key={draw.id}
                href={`/winners/${draw.id}`}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#232D4B] bg-[#080A12] p-4 transition-colors hover:border-[#00E5FF]/60 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{draw.platform.toUpperCase()}</Badge>
                    <span className="truncate text-sm font-medium text-[#F8FAFC]">
                      {draw.giveawayTitle}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-[#A5AEC8]">
                    {draw.eligibleCount} eligible · Winner(s):{" "}
                    <span className="text-[#00E5FF]">
                      {draw.winners.map((w) => w.username).join(", ")}
                    </span>
                  </p>
                </div>
                <div className="shrink-0 sm:text-right">
                  <p className="text-[11px] text-[#A5AEC8]">
                    {formatShortDate(draw.drawnAt)}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#FF3CAC]">
                    Certificate <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="min-w-0 p-5 sm:p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
              Clash of Clans Flagship
            </h2>
            <Link
              href="/coc"
              className="text-xs font-semibold text-[#00E5FF] hover:underline"
            >
              Open Hub
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {cocTournaments.slice(0, 3).map((tour) => (
              <div
                key={tour.id}
                className="rounded-xl border border-[#232D4B] bg-[#080A12] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge>
                    {tour.category === "clan_vs_clan" ? "Clan vs Clan" : "1v1"} ·{" "}
                    {tour.format.toUpperCase()}
                  </Badge>
                  <span className="text-[11px] text-[#A5AEC8] uppercase">
                    {tour.status.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-[#F8FAFC]">
                  {tour.title}
                </p>
                <p className="mt-1 text-xs text-[#A5AEC8]">
                  {tour.thDivisionLabel} · {tour.registeredSides.length}/
                  {tour.maxParticipants} registered
                </p>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-[#232D4B] pt-4">
            <p className="text-xs font-medium text-[#A5AEC8]">
              Top Verified Clan:{" "}
              <span className="font-semibold text-[#F8FAFC]">
                {cocClans[0]?.name} ({cocClans[0]?.clanTag})
              </span>
            </p>
          </div>
        </Card>
      </div>

      {/* Multi-Game Overview + Live API Matrix + Public Free-to-Play Trending Feed */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="min-w-0 p-5 sm:p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
              Multi-Game Tournaments &amp; Discovery
            </h2>
            <Link
              href="/tournaments"
              className="shrink-0 text-xs font-semibold text-[#00E5FF] hover:underline"
            >
              Browse All
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {tournaments.slice(0, 4).map((t) => (
              <Link
                key={t.id}
                href={`/tournaments/${t.id}`}
                className="min-w-0 rounded-xl border border-[#232D4B] bg-[#080A12] p-4 transition-colors hover:border-[#8B5CF6]/70"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00E5FF]">
                    <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.gameName}
                  </span>
                  <Badge variant="neutral">{t.format.toUpperCase()}</Badge>
                </div>
                <p className="mt-2 truncate text-sm font-semibold text-[#F8FAFC]">
                  {t.title}
                </p>
                <p className="mt-1 text-xs text-[#A5AEC8]">
                  {t.registeredParticipants.length}/{t.maxParticipants} teams ·{" "}
                  {t.bracketType.replace("_", " ")}
                </p>
              </Link>
            ))}
          </div>

          {feed?.publicGamesFeed?.available && feed.publicGamesFeed.items.length > 0 && (
            <div className="mt-6 border-t border-[#232D4B] pt-4">
              <div className="flex items-center justify-between">
                <p className="font-ui text-xs font-bold tracking-wider text-[#00E5FF] uppercase">
                  Live Trending Public Games ({feed.publicGamesFeed.source})
                </p>
              </div>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                {feed.publicGamesFeed.items.slice(0, 3).map((g) => (
                  <a
                    key={g.id}
                    href={g.game_url}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center gap-2.5 rounded-xl border border-[#232D4B] bg-[#080A12] p-2.5 hover:border-[#00E5FF]"
                  >
                    <img
                      src={g.thumbnail}
                      alt={g.title}
                      className="h-10 w-14 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#F8FAFC] group-hover:text-[#00E5FF]">
                        {g.title}
                      </p>
                      <p className="inline-flex items-center gap-1 text-[10px] text-[#A5AEC8]">
                        {g.genre} <ExternalLink className="h-2.5 w-2.5" />
                      </p>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
            API &amp; Integration Health
          </h2>
          <p className="mt-1 text-xs text-[#A5AEC8]">
            Honest live status (credentials remain server-side only).
          </p>
          <ul className="mt-4 space-y-2 text-xs">
            {[
              {
                name: "Supabase DB & Auth",
                ok: Boolean(health?.integrations.supabase),
                fallback: "Local JSON Store",
              },
              {
                name: "YouTube Data API v3",
                ok: Boolean(health?.integrations.youtube),
                fallback: "CSV / Paste Fallback",
              },
              {
                name: "Meta Instagram OAuth",
                ok: Boolean(health?.integrations.metaInstagram),
                fallback: "2-Col CSV / Paste Ready",
              },
              {
                name: "Discord OAuth2 & Bot",
                ok: Boolean(health?.integrations.discordBot || health?.integrations.discordOAuth),
                fallback: "Guess RNG & Webhook Ready",
              },
              {
                name: "Clash of Clans API",
                ok: Boolean(health?.integrations.clashOfClans),
                fallback: "Manual Tag Verification",
              },
            ].map((row) => (
              <li
                key={row.name}
                className="flex items-center justify-between rounded-xl border border-[#232D4B] bg-[#080A12] px-3 py-2.5"
              >
                <div>
                  <p className="font-medium text-[#F8FAFC]">{row.name}</p>
                  {!row.ok && (
                    <p className="text-[11px] text-[#A5AEC8]">{row.fallback}</p>
                  )}
                </div>
                <Badge variant={row.ok ? "success" : "warning"}>
                  {row.ok ? "Live" : "Needs Key"}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </AppShell>
  );
}
