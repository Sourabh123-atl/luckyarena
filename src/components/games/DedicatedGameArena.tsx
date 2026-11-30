"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Calendar,
  Crown,
  Gamepad2,
  GitBranch,
  PlusCircle,
  Sparkles,
  Sprout,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
} from "@/components/ui/primitives";
import { TournamentCard } from "@/components/tournaments/TournamentCard";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/components/auth/auth-context";
import { DEFAULT_GAMES, getGameBanner } from "@/lib/games";
import { formatShortDate } from "@/lib/utils";
import type { GameConfig, SiteAssets, Tournament } from "@/lib/types";

export type DedicatedThemeId = "brawl-stars" | "hay-day" | "clash-royale" | "default";

interface GameThemeSpec {
  badgeLabel: string;
  heroGlow: string;
  accentText: string;
  accentBorder: string;
  pillBg: string;
  ctaGradient: string;
  sectionTitles: {
    featured: string;
    primaryMode: string;
    secondaryMode: string;
    matches: string;
    leaderboard: string;
    champions: string;
    registerLabel: string;
  };
  defaultChampions: Array<{
    name: string;
    event: string;
    stat: string;
    season: string;
  }>;
}

const GAME_THEMES: Record<DedicatedThemeId, GameThemeSpec> = {
  "brawl-stars": {
    badgeLabel: "Brawl Arena · Solo & 3v3",
    heroGlow:
      "from-amber-400/20 via-[#8B5CF6]/20 to-[#100F26]",
    accentText: "text-amber-300",
    accentBorder: "border-amber-400/45",
    pillBg: "bg-amber-400/15 text-amber-200 border-amber-400/40",
    ctaGradient: "from-[#6366F1] via-[#8B5CF6] to-fuchsia-500",
    sectionTitles: {
      featured: "Featured Brawl Tournaments",
      primaryMode: "Solo Competitions",
      secondaryMode: "Team Competitions (3v3)",
      matches: "Upcoming Matches & Brackets",
      leaderboard: "Player Rankings",
      champions: "Recent Winners",
      registerLabel: "Register for Tournament",
    },
    defaultChampions: [
      {
        name: "Neon Mortis",
        event: "3v3 Brawl Ball Open",
        stat: "9 Wins · 0 Losses",
        season: "Season III · 2026",
      },
      {
        name: "CrowShadow",
        event: "Solo Showdown Masters",
        stat: "28 Trophy Points",
        season: "Season III · 2026",
      },
    ],
  },
  "hay-day": {
    badgeLabel: "Countryside & Derby Events",
    heroGlow:
      "from-emerald-400/20 via-sky-400/20 to-[#100F26]",
    accentText: "text-emerald-300",
    accentBorder: "border-emerald-400/45",
    pillBg: "bg-emerald-400/15 text-emerald-200 border-emerald-400/40",
    ctaGradient: "from-emerald-500 via-sky-500 to-[#6366F1]",
    sectionTitles: {
      featured: "Featured Competitions & Derbies",
      primaryMode: "Community Events",
      secondaryMode: "Seasonal Challenges",
      matches: "Upcoming Events",
      leaderboard: "Community Leaderboard",
      champions: "Event History & Honorees",
      registerLabel: "Participate in Event",
    },
    defaultChampions: [
      {
        name: "Clover Valley Farm",
        event: "Champions Neighborhood Derby",
        stat: "42 Derby Points",
        season: "Autumn Harvest · 2026",
      },
      {
        name: "Golden Wheat Co-op",
        event: "Valley Harvest Sprint",
        stat: "39 Derby Points",
        season: "Autumn Harvest · 2026",
      },
    ],
  },
  "clash-royale": {
    badgeLabel: "Royal Arena · 1v1 & Crowns",
    heroGlow:
      "from-sky-400/20 via-[#6366F1]/25 to-[#100F26]",
    accentText: "text-sky-300",
    accentBorder: "border-sky-400/45",
    pillBg: "bg-sky-400/15 text-sky-200 border-sky-400/40",
    ctaGradient: "from-[#6366F1] via-sky-500 to-[#8B5CF6]",
    sectionTitles: {
      featured: "Featured Royal Competitions",
      primaryMode: "1v1 Tournaments",
      secondaryMode: "Draft & Arena Cups",
      matches: "Upcoming Matches & Brackets",
      leaderboard: "Player Leaderboard",
      champions: "Recent Champions",
      registerLabel: "Register for Tournament",
    },
    defaultChampions: [
      {
        name: "RoyalPekka",
        event: "Royal Arena 1v1 Crown Cup",
        stat: "12 Crown Points",
        season: "Season III · 2026",
      },
      {
        name: "HogRider26",
        event: "Triple Draft Weekend Open",
        stat: "9 Crown Points",
        season: "Season III · 2026",
      },
    ],
  },
  default: {
    badgeLabel: "Competitive Esports Arena",
    heroGlow: "from-[#6366F1]/25 via-[#8B5CF6]/20 to-[#100F26]",
    accentText: "text-[#A78BFA]",
    accentBorder: "border-[#6366F1]/45",
    pillBg: "bg-[#6366F1]/20 text-[#A78BFA] border-[#6366F1]/45",
    ctaGradient: "from-[#6366F1] to-[#8B5CF6]",
    sectionTitles: {
      featured: "Featured Tournaments",
      primaryMode: "Solo & 1v1 Competitions",
      secondaryMode: "Team & Squad Competitions",
      matches: "Upcoming Matches & Brackets",
      leaderboard: "Player Rankings",
      champions: "Recent Champions",
      registerLabel: "Register for Tournament",
    },
    defaultChampions: [],
  },
};

export function DedicatedGameArena({ gameSlug }: { gameSlug: string }) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [loading, setLoading] = React.useState(true);
  const [tournaments, setTournaments] = React.useState<Tournament[]>([]);
  const [siteAssets, setSiteAssets] = React.useState<SiteAssets | undefined>();
  const [games, setGames] = React.useState<GameConfig[]>(DEFAULT_GAMES);
  const [selectedTournamentId, setSelectedTournamentId] = React.useState<string>("");
  const [participantNameDraft, setParticipantNameDraft] = React.useState<string | null>(null);
  const participantName = participantNameDraft ?? user?.username ?? "";
  const setParticipantName = (val: string) => setParticipantNameDraft(val);
  const [submitting, setSubmitting] = React.useState(false);

  const themeKey: DedicatedThemeId =
    gameSlug === "brawl-stars" ||
    gameSlug === "hay-day" ||
    gameSlug === "clash-royale"
      ? gameSlug
      : "default";
  const theme = GAME_THEMES[themeKey];

  const loadData = React.useCallback(() => {
    Promise.all([
      fetch(`/api/tournaments?game=${encodeURIComponent(gameSlug)}`).then((r) =>
        r.json()
      ),
      fetch("/api/assets").then((r) => r.json()).catch(() => null),
    ])
      .then(([tourData, assetData]) => {
        const list: Tournament[] = tourData?.tournaments || [];
        setTournaments(list);
        if (list[0]?.id) {
          setSelectedTournamentId((prev) => prev || list[0].id);
        }
        if (assetData?.siteAssets) setSiteAssets(assetData.siteAssets);
        if (Array.isArray(assetData?.games)) setGames(assetData.games);
      })
      .finally(() => setLoading(false));
  }, [gameSlug]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const game =
    games.find((g) => g.slug === gameSlug) ||
    DEFAULT_GAMES.find((g) => g.slug === gameSlug) || {
      slug: gameSlug,
      name: gameSlug
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" "),
      tagline: "Community Tournaments & Brackets",
      description:
        "Free-to-enter competitive tournaments, brackets, and live rankings.",
      modes: "Solo · Squad · Custom",
      bannerUrl: "/images/games/other-games.jpg",
      accentColor: "#6366F1",
      route: `/games/${gameSlug}`,
    };

  const bannerUrl = getGameBanner(game.slug, siteAssets, games);

  const primaryList = tournaments.filter(
    (t) => t.format === "solo" || t.format === "1v1"
  );
  const secondaryList = tournaments.filter(
    (t) => t.format !== "solo" && t.format !== "1v1"
  );
  const allMatches = tournaments.flatMap((t) =>
    t.matches.map((m) => ({ ...m, tournamentTitle: t.title }))
  );
  const allStandings = tournaments.flatMap((t) =>
    t.standings.map((s) => ({ ...s, tournamentTitle: t.title }))
  );

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTournamentId || !participantName.trim()) {
      toast({
        title: "Select tournament & enter name",
        description: "Choose an event and provide your player or team name.",
        type: "error",
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tournaments/${selectedTournamentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          participantName: participantName.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Registration failed",
          description: data.error || "Unable to register.",
          type: "error",
        });
        return;
      }
      toast({
        title: "Registered successfully!",
        description: `${participantName.trim()} joined ${data.tournament.title}.`,
        type: "success",
      });
      loadData();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#100F26] text-[#F5F5FF]">
      <Navbar />

      <main id="main-content" tabIndex={-1} className="flex-1">
        {/* Game Hero Banner */}
        <section className="relative overflow-hidden border-b border-[#302D55] py-10 sm:py-14">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${theme.heroGlow}`}
          />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div
              className={`overflow-hidden rounded-3xl border bg-[#171632] shadow-[0_24px_60px_-24px_rgba(99,102,241,0.5)] ${theme.accentBorder}`}
            >
              <div className="grid items-center lg:grid-cols-12">
                <div className="min-w-0 p-6 sm:p-8 lg:col-span-6 lg:p-10">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase ${theme.pillBg}`}
                  >
                    {gameSlug === "hay-day" ? (
                      <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : gameSlug === "clash-royale" ? (
                      <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {theme.badgeLabel}
                  </span>

                  <h1 className="font-display mt-4 text-[clamp(1.75rem,1.1rem+2.8vw,3.1rem)] font-bold tracking-tight text-[#F5F5FF]">
                    {game.name} Arena
                  </h1>
                  <p className={`mt-1 text-sm font-semibold ${theme.accentText}`}>
                    {game.tagline}
                  </p>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#A5A4C4]">
                    {game.description}
                  </p>

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <a
                      href="#register-section"
                      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-5 text-xs font-semibold text-[#F5F5FF] shadow-lg ${theme.ctaGradient}`}
                    >
                      <Trophy className="h-4 w-4" aria-hidden="true" />
                      {theme.sectionTitles.registerLabel}
                    </a>
                    <Link
                      href={`/tournaments/create?game=${encodeURIComponent(game.slug)}`}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#302D55] bg-[#1D1B3B] px-5 text-xs font-semibold text-[#F5F5FF] hover:border-[#6366F1]"
                    >
                      <PlusCircle className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
                      Host {game.name} Event
                    </Link>
                  </div>
                </div>

                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#100F26] lg:col-span-6 lg:aspect-auto lg:h-full lg:min-h-[340px]">
                  <img
                    src={bannerUrl}
                    alt={`${game.name} dedicated hero artwork`}
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171632] via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#171632] lg:via-transparent lg:to-transparent" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
          {/* Featured Tournaments */}
          <section>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className={`text-xs font-bold tracking-[0.2em] uppercase ${theme.accentText}`}>
                  Open &amp; Live
                </p>
                <h2 className="font-display mt-1 text-2xl font-bold text-[#F5F5FF]">
                  {theme.sectionTitles.featured}
                </h2>
              </div>
              <Link
                href={`/tournaments?game=${encodeURIComponent(game.slug)}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#A78BFA] hover:underline"
              >
                Filter in Tournament Engine
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                <Skeleton className="h-80 w-full" />
                <Skeleton className="h-80 w-full" />
              </div>
            ) : tournaments.length === 0 ? (
              <EmptyState
                icon={<Gamepad2 className="h-5 w-5" />}
                title={`No ${game.name} Events Yet`}
                description={`Launch the first ${game.name} tournament or community challenge in seconds.`}
                action={
                  <Link
                    href={`/tournaments/create?game=${encodeURIComponent(game.slug)}`}
                    className="inline-flex h-10 items-center rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-5 text-xs font-semibold text-[#F5F5FF]"
                  >
                    Create {game.name} Event
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {tournaments.map((t) => (
                  <TournamentCard
                    key={t.id}
                    tournament={t}
                    bannerUrl={bannerUrl}
                    onQuickRegister={(chosen) => {
                      setSelectedTournamentId(chosen.id);
                      document
                        .getElementById("register-section")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Solo / Primary vs Team / Secondary Modes */}
          <section className="grid gap-6 lg:grid-cols-2">
            <Card className="min-w-0 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F5F5FF]">
                  <Sparkles className={`h-5 w-5 ${theme.accentText}`} aria-hidden="true" />
                  {theme.sectionTitles.primaryMode}
                </h2>
                <Badge variant="primary">{primaryList.length} Events</Badge>
              </div>
              <div className="mt-4 space-y-3">
                {primaryList.length === 0 ? (
                  <p className="text-xs text-[#A5A4C4]">
                    No solo/1v1 competitions scheduled yet — host one from Create Tournament.
                  </p>
                ) : (
                  primaryList.map((t) => (
                    <Link
                      key={t.id}
                      href={`/tournaments/${t.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#302D55] bg-[#171632] p-4 transition-colors hover:border-[#6366F1] hover:bg-[#26234A]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#F5F5FF]">
                          {t.title}
                        </p>
                        <p className="tabular-nums mt-0.5 text-xs text-[#A5A4C4]">
                          {t.registeredParticipants.length}/{t.maxParticipants} players ·{" "}
                          {formatShortDate(t.startsAt)}
                        </p>
                      </div>
                      <Badge variant={t.status === "live" ? "success" : "primary"}>
                        {t.status.replace("_", " ")}
                      </Badge>
                    </Link>
                  ))
                )}
              </div>
            </Card>

            <Card className="min-w-0 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F5F5FF]">
                  <Users className={`h-5 w-5 ${theme.accentText}`} aria-hidden="true" />
                  {theme.sectionTitles.secondaryMode}
                </h2>
                <Badge variant="violet">{secondaryList.length} Events</Badge>
              </div>
              <div className="mt-4 space-y-3">
                {secondaryList.length === 0 ? (
                  <p className="text-xs text-[#A5A4C4]">
                    No team/seasonal events listed yet.
                  </p>
                ) : (
                  secondaryList.map((t) => (
                    <Link
                      key={t.id}
                      href={`/tournaments/${t.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#302D55] bg-[#171632] p-4 transition-colors hover:border-[#8B5CF6] hover:bg-[#26234A]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#F5F5FF]">
                          {t.title}
                        </p>
                        <p className="tabular-nums mt-0.5 text-xs text-[#A5A4C4]">
                          {t.registeredParticipants.length}/{t.maxParticipants} teams ·{" "}
                          {formatShortDate(t.startsAt)}
                        </p>
                      </div>
                      <Badge variant={t.status === "live" ? "success" : "primary"}>
                        {t.status.replace("_", " ")}
                      </Badge>
                    </Link>
                  ))
                )}
              </div>
            </Card>
          </section>

          {/* Upcoming Matches & Leaderboard */}
          <section className="grid gap-6 lg:grid-cols-12">
            <Card className="min-w-0 p-5 sm:p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F5F5FF]">
                  <GitBranch className={`h-5 w-5 ${theme.accentText}`} aria-hidden="true" />
                  {theme.sectionTitles.matches}
                </h2>
                <Link
                  href="/brackets"
                  className="text-xs font-semibold text-[#A78BFA] hover:underline"
                >
                  Full Brackets →
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {allMatches.length === 0 ? (
                  <p className="text-xs text-[#A5A4C4]">
                    Brackets generate automatically once 2+ participants register.
                  </p>
                ) : (
                  allMatches.map((m) => (
                    <div
                      key={m.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-[#302D55] bg-[#171632] p-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-[#A78BFA]">
                          {m.tournamentTitle} · Round {m.roundNumber}
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#F5F5FF]">
                          {m.participantA}{" "}
                          <span className="mx-1.5 text-xs font-normal text-[#A5A4C4]">
                            vs
                          </span>{" "}
                          {m.participantB}
                        </p>
                        <p className="tabular-nums mt-0.5 flex items-center gap-1.5 text-xs text-[#A5A4C4]">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          {formatShortDate(m.scheduledAt)}
                          {m.roomCode ? ` · ${m.roomCode}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 self-start sm:self-center">
                        <span className="tabular-nums rounded-lg border border-[#302D55] bg-[#100F26] px-3 py-1.5 text-sm font-bold text-[#F5F5FF]">
                          {m.scoreA} – {m.scoreB}
                        </span>
                        <Badge variant={m.status === "verified" ? "success" : "neutral"}>
                          {m.status}
                        </Badge>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card className="min-w-0 p-5 sm:p-6 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F5F5FF]">
                  <Award className={`h-5 w-5 ${theme.accentText}`} aria-hidden="true" />
                  {theme.sectionTitles.leaderboard}
                </h2>
                <Link
                  href="/leaderboard"
                  className="text-xs font-semibold text-[#A78BFA] hover:underline"
                >
                  Global →
                </Link>
              </div>
              <div className="mt-4 space-y-2.5">
                {allStandings.length === 0 ? (
                  <p className="text-xs text-[#A5A4C4]">
                    Standings populate as verified match scores are submitted.
                  </p>
                ) : (
                  allStandings
                    .sort((a, b) => b.points - a.points)
                    .slice(0, 6)
                    .map((s, idx) => (
                      <div
                        key={`${s.tournamentTitle}-${s.participantName}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#302D55] bg-[#171632] px-4 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="tabular-nums flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#26234A] text-xs font-bold text-[#A78BFA]">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#F5F5FF]">
                              {s.participantName}
                            </p>
                            <p className="tabular-nums truncate text-[11px] text-[#A5A4C4]">
                              {s.wins}W – {s.losses}L · {s.tournamentTitle}
                            </p>
                          </div>
                        </div>
                        <span className="tabular-nums shrink-0 text-sm font-bold text-[#A78BFA]">
                          {s.points} pts
                        </span>
                      </div>
                    ))
                )}
              </div>
            </Card>
          </section>

          {/* Recent Champions + Registration Box */}
          <section id="register-section" className="grid gap-6 lg:grid-cols-12">
            <Card className="min-w-0 p-5 sm:p-6 lg:col-span-6">
              <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F5F5FF]">
                <Crown className={`h-5 w-5 ${theme.accentText}`} aria-hidden="true" />
                {theme.sectionTitles.champions}
              </h2>
              <div className="mt-4 space-y-3">
                {theme.defaultChampions.length > 0 ? (
                  theme.defaultChampions.map((c) => (
                    <div
                      key={c.name}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#302D55] bg-[#171632] p-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#F5F5FF]">{c.name}</p>
                        <p className="text-xs text-[#A5A4C4]">
                          {c.event} · {c.season}
                        </p>
                      </div>
                      <Badge variant="success">{c.stat}</Badge>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#A5A4C4]">
                    Champions from completed {game.name} cups will appear here.
                  </p>
                )}
              </div>
            </Card>

            <Card className="min-w-0 border-[#6366F1]/50 p-5 sm:p-6 lg:col-span-6">
              <h2 className="font-display text-xl font-bold text-[#F5F5FF]">
                {theme.sectionTitles.registerLabel}
              </h2>
              <p className="mt-1 text-xs text-[#A5A4C4]">
                Free-to-enter tournament registration persisted directly to the LuckyArena tournament database.
              </p>

              <form onSubmit={handleRegister} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="game-reg-tour"
                    className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                  >
                    Select {game.name} Event
                  </label>
                  <select
                    id="game-reg-tour"
                    value={selectedTournamentId}
                    onChange={(e) => setSelectedTournamentId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#302D55] bg-[#100F26] px-3 text-sm text-[#F5F5FF] focus:border-[#6366F1] focus:outline-none"
                  >
                    {tournaments.length === 0 ? (
                      <option value="">No open events available</option>
                    ) : (
                      tournaments.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title} ({t.registeredParticipants.length}/{t.maxParticipants})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="game-reg-name"
                    className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                  >
                    Player Tag / Team Name
                  </label>
                  <Input
                    id="game-reg-name"
                    value={participantName}
                    onChange={(e) => setParticipantName(e.target.value)}
                    placeholder={`Enter your ${game.name} player or squad name`}
                    required
                  />
                </div>

                <Button
                  type="submit"
                  disabled={submitting || tournaments.length === 0}
                  className="w-full"
                >
                  {submitting ? "Submitting Registration..." : theme.sectionTitles.registerLabel}
                </Button>
              </form>
            </Card>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
