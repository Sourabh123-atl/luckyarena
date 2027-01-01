"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Award,
  CheckCircle2,
  Crown,
  Gamepad2,
  ImageIcon,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import {
  DiscordIcon,
  FacebookIcon,
  InstagramIcon,
  TikTokIcon,
  YoutubeIcon,
} from "@/components/ui/brand-icons";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Badge } from "@/components/ui/primitives";
import { GameCard } from "@/components/games/GameCard";
import {
  CocTournamentFeatureCard,
  TournamentCard,
} from "@/components/tournaments/TournamentCard";
import { useAuth } from "@/components/auth/auth-context";
import {
  DEFAULT_HERO_BANNER_URL,
  DEFAULT_HERO_HEADLINE,
  DEFAULT_HERO_SUBTITLE,
  DEFAULT_GAMES,
  getGameBanner,
} from "@/lib/games";
import { formatShortDate } from "@/lib/utils";
import type {
  AuditLogEntry,
  CocChampion,
  CocTournament,
  GameConfig,
  GiveawayDrawLog,
  SiteAssets,
  Tournament,
} from "@/lib/types";

interface LiveStats {
  totalGiveaways: number;
  totalTournaments: number;
  totalParticipants: number;
  totalWinners: number;
}

const PICKER_PLATFORMS = [
  {
    id: "youtube",
    title: "YouTube Picker",
    description: "Pick winners from YouTube comments via Data API v3 or CSV.",
    href: "/giveaways/youtube",
    badge: "Official API",
    accent: "from-red-500/20 to-[#1D1B3B] border-red-500/35 hover:border-red-400/70",
    iconWrap: "bg-red-500/15 text-red-400 border-red-500/35",
    icon: <YoutubeIcon className="h-5 w-5" />,
  },
  {
    id: "instagram",
    title: "Instagram Picker",
    description: "Launch the connected Instagram Comment Picker or official Meta OAuth draw.",
    href: "/giveaways/instagram",
    badge: "Live Picker",
    accent: "from-pink-500/20 to-[#1D1B3B] border-pink-500/35 hover:border-pink-400/70",
    iconWrap: "bg-pink-500/15 text-pink-300 border-pink-500/35",
    icon: <InstagramIcon className="h-5 w-5" />,
  },
  {
    id: "tiktok",
    title: "TikTok Picker",
    description: "Run verified TikTok giveaway draws with CSV & bulk entry.",
    href: "/giveaways/tiktok",
    badge: "CSV + API Ready",
    accent: "from-cyan-500/20 to-[#1D1B3B] border-cyan-500/35 hover:border-cyan-400/70",
    iconWrap: "bg-cyan-500/15 text-cyan-300 border-cyan-500/35",
    icon: <TikTokIcon className="h-5 w-5" />,
  },
  {
    id: "facebook",
    title: "Facebook Picker",
    description: "Official Page post picker where supported, plus CSV import.",
    href: "/giveaways/facebook",
    badge: "Official / CSV",
    accent: "from-blue-500/20 to-[#1D1B3B] border-blue-500/35 hover:border-blue-400/70",
    iconWrap: "bg-blue-500/15 text-blue-400 border-blue-500/35",
    icon: <FacebookIcon className="h-5 w-5" />,
  },
  {
    id: "discord",
    title: "Discord Giveaway Hub",
    description: "Run Guess the Number, chat/reaction draws & all arena mini-games.",
    href: "/giveaways/discord",
    badge: "Guess + Games",
    accent: "from-indigo-500/25 via-[#8B5CF6]/20 to-[#22D3EE]/15 border-indigo-400/45 hover:border-[#22D3EE]",
    iconWrap: "bg-indigo-500/20 text-indigo-300 border-indigo-400/40",
    icon: <DiscordIcon className="h-5 w-5" />,
  },
  {
    id: "manual",
    title: "Manual Entry Picker",
    description: "Paste lists or upload CSV files for instant unbiased draws.",
    href: "/giveaways/manual",
    badge: "Instant RNG",
    accent: "from-[#6366F1]/25 to-[#1D1B3B] border-[#6366F1]/45 hover:border-[#A78BFA]",
    iconWrap: "bg-[#6366F1]/20 text-[#A78BFA] border-[#6366F1]/40",
    icon: <Sparkles className="h-5 w-5" aria-hidden="true" />,
  },
];

const COC_QUICK_MODES = [
  { label: "Clan vs Clan", href: "/coc?tab=cvc" },
  { label: "5v5", href: "/coc?tab=cvc" },
  { label: "10v10", href: "/coc?tab=cvc" },
  { label: "15v15", href: "/coc?tab=cvc" },
  { label: "30v30", href: "/coc?tab=cvc" },
  { label: "Custom War", href: "/coc?tab=challenges" },
  { label: "Individual 1v1", href: "/coc?tab=1v1" },
  { label: "Town Hall Divisions", href: "/coc?tab=1v1" },
  { label: "Clan Rankings", href: "/coc?tab=rankings" },
  { label: "Player Rankings", href: "/coc?tab=players" },
  { label: "Upcoming Wars", href: "/coc?tab=overview" },
  { label: "Past Champions", href: "/coc?tab=rankings" },
];

export function LandingClient({ initialStats }: { initialStats: LiveStats }) {
  const { user } = useAuth();
  const [stats, setStats] = React.useState<LiveStats>(initialStats);
  const [siteAssets, setSiteAssets] = React.useState<SiteAssets>({
    heroBannerUrl: DEFAULT_HERO_BANNER_URL,
    heroHeadline: DEFAULT_HERO_HEADLINE,
    heroSubtitle: DEFAULT_HERO_SUBTITLE,
    gameArtworks: {},
  });
  const [games, setGames] = React.useState<GameConfig[]>(DEFAULT_GAMES);
  const [tournaments, setTournaments] = React.useState<Tournament[]>([]);
  const [cocTournaments, setCocTournaments] = React.useState<CocTournament[]>([]);
  const [cocChampions, setCocChampions] = React.useState<CocChampion[]>([]);
  const [draws, setDraws] = React.useState<GiveawayDrawLog[]>([]);
  const [auditLogs, setAuditLogs] = React.useState<AuditLogEntry[]>([]);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/health").then((r) => r.json()).catch(() => null),
      fetch("/api/tournaments").then((r) => r.json()).catch(() => null),
      fetch("/api/coc").then((r) => r.json()).catch(() => null),
      fetch("/api/giveaways/history").then((r) => r.json()).catch(() => null),
    ]).then(([health, tourData, cocData, drawData]) => {
      if (health?.stats) setStats(health.stats);
      if (health?.siteAssets) setSiteAssets(health.siteAssets);
      if (Array.isArray(health?.games) && health.games.length > 0) {
        setGames(health.games);
      }
      if (tourData?.tournaments) setTournaments(tourData.tournaments);
      if (cocData?.tournaments) setCocTournaments(cocData.tournaments);
      if (cocData?.champions) setCocChampions(cocData.champions);
      if (drawData?.draws) setDraws(drawData.draws);
      if (cocData?.auditLogs) setAuditLogs(cocData.auditLogs);
    });
  }, []);

  const trendingGames = games.filter((g) => g.isTrending).slice(0, 4);
  const moreGames = games.filter((g) => !g.isTrending);

  const countForGame = (slug: string) => {
    if (slug === "clash-of-clans") return Math.max(cocTournaments.length, 3);
    if (slug === "other-games") {
      const known = new Set(DEFAULT_GAMES.map((d) => d.slug));
      return tournaments.filter((t) => !known.has(t.gameSlug)).length;
    }
    return tournaments.filter((t) => t.gameSlug === slug).length;
  };

  const featuredMultiGame = tournaments.slice(0, 4);
  const featuredCoc = cocTournaments.slice(0, 2);

  return (
    <div className="flex min-h-dvh flex-col bg-[#100F26] text-[#F5F5FF]">
      <Navbar />

      <main id="main-content" tabIndex={-1} className="flex-1">
        {/* 1. HERO BANNER SECTION */}
        <section className="relative overflow-hidden border-b border-[#321D57] bg-[#090612] pt-6 pb-10 sm:pt-12 sm:pb-16 lg:py-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(236,72,153,0.2),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(139,92,246,0.24),transparent_55%),radial-gradient(ellipse_at_center,rgba(251,191,36,0.08),transparent_60%)]"
          />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="overflow-hidden rounded-3xl border border-[#EC4899]/35 bg-[#180E2B]/90 p-5 shadow-[0_24px_70px_-18px_rgba(236,72,153,0.38)] backdrop-blur-md sm:p-8 lg:p-10">
              <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
                {/* Left Column: Text & CTAs */}
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="min-w-0 lg:col-span-6"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-[#FDE68A] uppercase">
                      <Crown className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                      Esports &amp; Creator Giveaways
                    </span>
                    {(user?.role === "admin" || user?.role === "organizer") && (
                      <Link
                        href="/admin#assets"
                        className="inline-flex items-center gap-1 rounded-full border border-[#302D55] bg-[#100F26] px-2.5 py-0.5 text-[11px] font-medium text-[#A5A4C4] hover:border-[#22D3EE] hover:text-[#F5F5FF]"
                      >
                        <ImageIcon className="h-3 w-3" aria-hidden="true" />
                        Edit Hero
                      </Link>
                    )}
                  </div>

                  <h1 className="font-display mt-4 text-[clamp(1.85rem,1.1rem+3.2vw,3.4rem)] font-bold tracking-tight leading-[1.08] text-[#F5F5FF]">
                    {siteAssets.heroHeadline.includes("YOUR ARENA.") ? (
                      <>
                        YOUR LUCK.{" "}
                        <span className="bg-gradient-to-r from-[#FBBF24] via-[#EC4899] to-[#A855F7] bg-clip-text text-transparent">
                          YOUR ARENA.
                        </span>{" "}
                        YOUR MOMENT.
                      </>
                    ) : (
                      siteAssets.heroHeadline
                    )}
                  </h1>

                  <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#A5A4C4] sm:text-base">
                    {siteAssets.heroSubtitle}
                  </p>

                  <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <Link
                      href="/tournaments"
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#EC4899] via-[#D946EF] to-[#8B5CF6] px-6 text-sm font-semibold text-[#FFFFFF] shadow-[0_12px_30px_-8px_rgba(236,72,153,0.62)] transition-all hover:brightness-110"
                    >
                      <Trophy className="h-4 w-4" aria-hidden="true" />
                      Explore Tournaments
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/giveaways/youtube"
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#FBBF24]/50 bg-[#22143D] px-6 text-sm font-semibold text-[#F8F7FF] transition-colors hover:border-[#FBBF24] hover:bg-[#2C1A4E]"
                    >
                      <Sparkles className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />
                      Start a Giveaway
                    </Link>
                  </div>

                  {/* Mobile App-Style Quick Action Chips */}
                  <div className="mt-5 flex gap-2 overflow-x-auto pb-1 no-scrollbar lg:hidden">
                    {[
                      { label: "YouTube Picker", href: "/giveaways/youtube" },
                      { label: "Instagram Picker", href: "/giveaways/instagram" },
                      { label: "Discord Guess", href: "/giveaways/discord" },
                      { label: "Lucky Wheel", href: "/tools/wheel" },
                      { label: "CoC Hub", href: "/coc" },
                      { label: "Leaderboard", href: "/leaderboard" },
                    ].map((q) => (
                      <Link
                        key={q.href}
                        href={q.href}
                        className="shrink-0 rounded-full border border-[#302D55] bg-[#100F26] px-3.5 py-1.5 text-xs font-semibold text-[#F5F5FF] hover:border-[#22D3EE]"
                      >
                        {q.label}
                      </Link>
                    ))}
                  </div>

                  {/* Quick Trust Pills */}
                  <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#A5A4C4]">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#22D3EE]" />
                      Server-Side Cryptographic RNG
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
                      Installable Mobile &amp; Desktop App
                    </span>
                  </div>
                </motion.div>

                {/* Right Column: Replaceable Hero Gaming Artwork */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.45, delay: 0.05 }}
                  className="min-w-0 lg:col-span-6"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#6366F1]/40 bg-[#100F26] shadow-[0_18px_50px_-14px_rgba(99,102,241,0.55)]">
                    <img
                      src={siteAssets.heroBannerUrl || DEFAULT_HERO_BANNER_URL}
                      alt="LuckyArena featured gaming characters and esports arena"
                      className="h-full w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#100F26]/75 via-transparent to-transparent" />
                    <div className="absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-lg border border-[#263044] bg-[#0B0E14]/90 px-3 py-1 text-[11px] font-semibold text-[#F4F6FB] backdrop-blur-xs">
                        Clash of Clans · BGMI · Brawl Stars · Free Fire · Valorant
                      </span>
                      <Link
                        href="/coc"
                        className="rounded-lg bg-[#6366F1]/90 px-3 py-1 text-[11px] font-semibold text-[#F5F5FF] hover:bg-[#6366F1]"
                      >
                        Flagship Arena →
                      </Link>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>

            {/* Live Platform Telemetry Strip */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              {[
                { label: "Verified Giveaways", value: stats.totalGiveaways },
                { label: "Active Tournaments", value: stats.totalTournaments },
                {
                  label: "Eligible Entries",
                  value: stats.totalParticipants.toLocaleString(),
                },
                { label: "Crowned Winners", value: stats.totalWinners },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-[#302D55] bg-[#171632] px-4 py-4 text-center transition-colors hover:border-[#6366F1]/50"
                >
                  <p className="font-display tabular-nums text-2xl font-bold text-[#A78BFA] sm:text-3xl">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-[11px] font-medium tracking-wide text-[#A5A4C4] uppercase">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 2. TRENDING GAMES + EXPLORE MORE GAMES */}
        <section className="border-b border-[#302D55] bg-[#171632]/50 py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-[0.2em] text-[#A78BFA] uppercase">
                  Curated Arenas
                </p>
                <h2 className="font-display mt-1 text-2xl font-bold text-[#F5F5FF] sm:text-3xl">
                  TRENDING GAMES
                </h2>
              </div>
              <Link
                href="/games"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#A78BFA] hover:text-[#F5F5FF]"
              >
                Explore All Games
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {/* Mobile: horizontal snap cards; Tablet: 2x2; Desktop: 4-column */}
            <div className="no-scrollbar mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-2 md:overflow-visible md:pb-0 lg:grid-cols-4">
              {trendingGames.map((game) => (
                <div
                  key={game.slug}
                  className="w-[78vw] max-w-[300px] shrink-0 snap-start md:w-auto md:max-w-none"
                >
                  <GameCard
                    game={game}
                    tournamentCount={countForGame(game.slug)}
                  />
                </div>
              ))}
            </div>

            {/* Explore More Games */}
            <div className="mt-10 rounded-2xl border border-[#302D55] bg-[#171632] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#F5F5FF]">
                    Explore More Games
                  </h3>
                  <p className="text-xs text-[#A5A4C4]">
                    Clash Royale, Valorant, BGMI, Free Fire, and admin-configured custom titles
                  </p>
                </div>
                <Link
                  href="/tournaments/create"
                  className="text-xs font-semibold text-[#A78BFA] hover:underline"
                >
                  + Host Custom Game
                </Link>
              </div>
              <div className="mt-5 grid grid-cols-1 gap-3.5 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
                {moreGames.map((game) => (
                  <GameCard
                    key={game.slug}
                    game={game}
                    tournamentCount={countForGame(game.slug)}
                    variant="compact"
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 3. RANDOM COMMENT PICKER (BOXED SECTION ON HOMEPAGE) */}
        <section className="border-b border-[#302D55] py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl border border-[#302D55] bg-[#171632] p-5 sm:p-8">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#F5F5FF] sm:text-3xl">
                    RANDOM COMMENT PICKER
                  </h2>
                  <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#A5A4C4] sm:text-sm">
                    Pick a verified random winner from social post comments or
                    manual lists with duplicate filtering and shareable results.
                  </p>
                </div>
                <Link
                  href="/giveaways/history"
                  className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-[#302D55] bg-[#1D1B3B] px-4 text-xs font-semibold text-[#F5F5FF] hover:border-[#6366F1]"
                >
                  <Award className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
                  Winner History
                </Link>
              </div>

              <div className="mt-7 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                {PICKER_PLATFORMS.map((p) => (
                  <Link
                    key={p.id}
                    href={p.href}
                    className="group flex flex-col justify-between rounded-2xl border border-[#302D55] bg-[#1D1B3B] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6366F1] hover:bg-[#26234A]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`flex h-10 w-10 items-center justify-center rounded-xl border ${p.iconWrap}`}
                        >
                          {p.icon}
                        </span>
                        <span className="text-[10px] font-medium text-[#A5A4C4]">
                          {p.badge}
                        </span>
                      </div>
                      <h3 className="font-display mt-4 text-base font-bold text-[#F5F5FF]">
                        {p.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#A5A4C4]">
                        {p.description}
                      </p>
                    </div>
                    <span className="mt-4 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#6366F1] px-3 text-xs font-semibold text-[#F5F5FF] transition-colors group-hover:bg-[#5558E6]">
                      Open Picker
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. GAMING TOURNAMENTS & CLASH OF CLANS FLAGSHIP */}
        <section className="border-b border-[#302D55] bg-[#171632]/40 py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-[0.2em] text-[#A78BFA] uppercase">
                  Competitive Brackets
                </p>
                <h2 className="font-display mt-1 text-2xl font-bold text-[#F5F5FF] sm:text-3xl">
                  GAMING TOURNAMENTS
                </h2>
              </div>
              <Link
                href="/tournaments"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#A78BFA] hover:text-[#F5F5FF]"
              >
                Open Tournament Hub
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {/* Clash of Clans Flagship Card */}
            <div className="mt-7 overflow-hidden rounded-3xl border border-[#6366F1]/55 bg-[#1D1B3B] shadow-[0_20px_50px_-20px_rgba(99,102,241,0.45)]">
              <div className="grid lg:grid-cols-12">
                <div className="relative min-h-[220px] lg:col-span-5">
                  <img
                    src={getGameBanner("clash-of-clans", siteAssets)}
                    alt="Clash of Clans Flagship Tournament Artwork"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1D1B3B] via-[#100F26]/30 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#1D1B3B]" />
                  <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                    <Badge variant="primary">
                      <Shield className="h-3 w-3" aria-hidden="true" />
                      Flagship Category
                    </Badge>
                    <Badge variant="success">Free Entry</Badge>
                  </div>
                </div>

                <div className="min-w-0 p-6 sm:p-8 lg:col-span-7">
                  <h3 className="font-display text-2xl font-bold text-[#F5F5FF] sm:text-3xl">
                    Clash of Clans Competitive Hub
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#A5A4C4]">
                    Organize Clan vs Clan wars, Individual 1v1 Town Hall
                    divisions, Clan &amp; Player rankings, War Challenge
                    matchmaking, evidence verification, and dispute resolution.
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {COC_QUICK_MODES.map((m) => (
                      <Link
                        key={m.label}
                        href={m.href}
                        className="rounded-lg border border-[#302D55] bg-[#171632] px-3 py-1.5 text-xs font-medium text-[#F5F5FF] transition-colors hover:border-[#8B5CF6] hover:bg-[#26234A] hover:text-[#A78BFA]"
                      >
                        {m.label}
                      </Link>
                    ))}
                  </div>

                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      href="/coc"
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-5 text-xs font-semibold text-[#F5F5FF] shadow-[0_8px_22px_-8px_rgba(99,102,241,0.8)] hover:from-[#5558E6] hover:to-[#7C4DFF]"
                    >
                      <Swords className="h-4 w-4" aria-hidden="true" />
                      Enter Clash of Clans Arena
                    </Link>
                    <Link
                      href="/coc?tab=create"
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#302D55] bg-[#171632] px-5 text-xs font-semibold text-[#F5F5FF] hover:border-[#6366F1]"
                    >
                      Host Clan War
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            {/* Featured Tournaments Grid */}
            <div className="mt-10">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-xl font-bold text-[#F5F5FF]">
                  Featured Tournaments
                </h3>
                <Link
                  href="/tournaments"
                  className="text-xs font-semibold text-[#A78BFA] hover:underline"
                >
                  View All ({tournaments.length + cocTournaments.length}) →
                </Link>
              </div>
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {featuredCoc.map((ct) => (
                  <CocTournamentFeatureCard
                    key={ct.id}
                    tournament={ct}
                    bannerUrl={getGameBanner("clash-of-clans", siteAssets)}
                  />
                ))}
                {featuredMultiGame.map((t) => (
                  <TournamentCard
                    key={t.id}
                    tournament={t}
                    bannerUrl={getGameBanner(t.gameSlug, siteAssets, games)}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 5. RECENT WINNERS & LATEST ACTIVITY */}
        <section className="border-b border-[#302D55] py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-12">
              {/* Recent Winners Showcase */}
              <div className="min-w-0 lg:col-span-7">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold tracking-[0.2em] text-[#A78BFA] uppercase">
                      Hall of Champions
                    </p>
                    <h2 className="font-display mt-1 text-2xl font-bold text-[#F5F5FF]">
                      RECENT WINNERS
                    </h2>
                  </div>
                  <Link
                    href="/giveaways/history"
                    className="text-xs font-semibold text-[#A78BFA] hover:underline"
                  >
                    All Reveals →
                  </Link>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {draws.slice(0, 2).map((draw) => {
                    const w = draw.winners[0];
                    if (!w) return null;
                    return (
                      <Link
                        key={draw.id}
                        href={`/winners/${draw.id}`}
                        className="group flex flex-col justify-between rounded-2xl border border-[#302D55] bg-[#1D1B3B] p-5 transition-all hover:border-[#8B5CF6] hover:bg-[#26234A]"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="font-display flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#A78BFA] bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-base font-bold text-[#F5F5FF]">
                            {w.username.replace(/^@/, "").slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <Badge variant="primary" className="mb-1">
                              <Trophy className="h-3 w-3" aria-hidden="true" />
                              {draw.platform.toUpperCase()} Winner
                            </Badge>
                            <p className="font-display truncate text-lg font-bold text-[#F5F5FF]">
                              {w.username}
                            </p>
                          </div>
                        </div>
                        <p className="mt-3 line-clamp-1 text-xs font-medium text-[#A78BFA]">
                          {draw.giveawayTitle}
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs italic text-[#A5A4C4]">
                          &ldquo;{w.winningComment}&rdquo;
                        </p>
                      </Link>
                    );
                  })}

                  {cocChampions.slice(0, 2).map((champ) => (
                    <Link
                      key={champ.id}
                      href="/coc?tab=rankings"
                      className="group flex flex-col justify-between rounded-2xl border border-[#302D55] bg-[#1D1B3B] p-5 transition-all hover:border-[#8B5CF6] hover:bg-[#26234A]"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="font-display flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-amber-400/70 bg-[#171632] text-base font-bold text-amber-300">
                          <Crown className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <Badge variant="warning" className="mb-1">
                            Clash of Clans Champion
                          </Badge>
                          <p className="font-display truncate text-lg font-bold text-[#F5F5FF]">
                            {champ.winnerName}
                          </p>
                        </div>
                      </div>
                      <p className="mt-3 line-clamp-1 text-xs font-medium text-[#A78BFA]">
                        {champ.tournamentTitle}
                      </p>
                      <p className="tabular-nums mt-1 text-xs text-[#A5A4C4]">
                        {champ.totalStars}★ · {champ.avgDestruction}% Avg Destruction
                      </p>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Latest Activity Feed */}
              <div className="min-w-0 lg:col-span-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold tracking-[0.2em] text-[#A78BFA] uppercase">
                      Live Feed
                    </p>
                    <h2 className="font-display mt-1 text-2xl font-bold text-[#F5F5FF]">
                      LATEST ACTIVITY
                    </h2>
                  </div>
                  <Link
                    href="/dashboard"
                    className="text-xs font-semibold text-[#A78BFA] hover:underline"
                  >
                    Dashboard →
                  </Link>
                </div>

                <div className="mt-5 space-y-3 rounded-2xl border border-[#302D55] bg-[#171632] p-4">
                  {auditLogs.slice(0, 5).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start gap-3 rounded-xl border border-[#302D55] bg-[#1D1B3B] p-3.5"
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#6366F1]/20 text-[#A78BFA]">
                        <Activity className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-[#F5F5FF]">
                            {log.actor}
                          </span>
                          <span className="tabular-nums text-[10px] text-[#A5A4C4]">
                            {formatShortDate(log.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#A5A4C4]">
                          {log.summary}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. COMMUNITY CTA BANNER */}
        <section className="py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-3xl border border-[#6366F1]/50 bg-gradient-to-r from-[#171632] via-[#1D1B3B] to-[#26234A] shadow-[0_22px_55px_-20px_rgba(99,102,241,0.5)]">
              <div className="grid items-center gap-6 lg:grid-cols-12">
                <div className="min-w-0 p-7 sm:p-10 lg:col-span-7">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-[#F5F5FF]">
                    <Users className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h2 className="font-display mt-4 text-2xl font-bold text-[#F5F5FF] sm:text-4xl">
                    BE A PART OF LUCKYARENA
                  </h2>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#A5A4C4]">
                    Launch verifiable social giveaways, register your Clash of Clans
                    roster, or compete across Brawl Stars, Hay Day, Clash Royale, BGMI,
                    Valorant, and Minecraft.
                  </p>
                  <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                    <Link
                      href="/signup"
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-6 text-sm font-semibold text-[#F5F5FF] shadow-[0_8px_22px_-8px_rgba(99,102,241,0.8)] hover:from-[#5558E6] hover:to-[#7C4DFF]"
                    >
                      <Gamepad2 className="h-4 w-4" aria-hidden="true" />
                      Join Community
                    </Link>
                    <Link
                      href="/dashboard"
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#302D55] bg-[#100F26] px-6 text-sm font-semibold text-[#F5F5FF] hover:border-[#8B5CF6]"
                    >
                      Open Command Dashboard
                    </Link>
                  </div>
                </div>
                <div className="relative aspect-[16/10] w-full overflow-hidden lg:col-span-5 lg:h-full lg:min-h-[280px]">
                  <img
                    src="/images/arena-trophy.jpg"
                    alt="LuckyArena championship trophy and esports stadium"
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1D1B3B] via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#1D1B3B] lg:via-transparent lg:to-transparent" />
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
