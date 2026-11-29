"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Crown,
  Gamepad2,
  Lock,
  Shield,
  Sparkles,
  Swords,
  Trophy,
} from "lucide-react";
import { InstagramIcon, YoutubeIcon } from "@/components/ui/brand-icons";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Badge, Card } from "@/components/ui/primitives";

interface LiveStats {
  totalGiveaways: number;
  totalTournaments: number;
  totalParticipants: number;
  totalWinners: number;
}

export function LandingClient({ initialStats }: { initialStats: LiveStats }) {
  const [stats, setStats] = React.useState<LiveStats>(initialStats);

  React.useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        if (d?.stats) setStats(d.stats);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#101010] text-[#F5F0E8]">
      <Navbar />

      <main id="main-content" tabIndex={-1} className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[#303030] py-20 sm:py-28">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,175,114,0.09),transparent_60%)]"
          />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="mx-auto max-w-3xl text-center"
            >
              <Badge className="mb-6">
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                Giveaways · Tournaments · Auditable Winners
              </Badge>

              <h1 className="font-display text-4xl font-semibold tracking-tight text-[#F5F0E8] sm:text-6xl sm:leading-[1.1]">
                Your Luck. Your Arena.{" "}
                <span className="text-[#D4AF72]">Your Moment.</span>
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#929292] sm:text-lg">
                An all-in-one creator giveaway suite and competitive esports
                platform. Pick cryptographically verified YouTube &amp; Instagram
                comment winners, or host Clash of Clans wars, 1v1 duels, and
                multi-game brackets under one roof.
              </p>

              <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
                <Link
                  href="/giveaways/youtube"
                  className="inline-flex h-12 items-center gap-2 rounded-md bg-[#D4AF72] px-7 text-sm font-semibold text-[#101010] transition-colors hover:bg-[#E5C68E]"
                >
                  Start Giveaway
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/coc"
                  className="inline-flex h-12 items-center gap-2 rounded-md border border-[#D4AF72]/50 bg-[#191919] px-7 text-sm font-medium text-[#F5F0E8] transition-colors hover:border-[#D4AF72] hover:text-[#D4AF72]"
                >
                  Explore Tournaments
                  <Swords className="h-4 w-4 text-[#D4AF72]" aria-hidden="true" />
                </Link>
              </div>
            </motion.div>

            {/* Luxury Telemetry Preview Bar */}
            <div className="mx-auto mt-16 grid max-w-5xl grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: "Verified Giveaways", value: stats.totalGiveaways },
                { label: "Active Tournaments", value: stats.totalTournaments },
                { label: "Eligible Entries", value: stats.totalParticipants.toLocaleString() },
                { label: "Crowned Winners", value: stats.totalWinners },
              ].map((stat) => (
                <Card
                  key={stat.label}
                  className="p-5 text-center transition-colors hover:border-[#D4AF72]/40"
                >
                  <p className="font-display text-2xl font-semibold text-[#D4AF72] sm:text-3xl">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs tracking-wide text-[#929292] uppercase">
                    {stat.label}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* YouTube & Instagram Giveaway Feature Cards */}
        <section className="border-b border-[#303030] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold tracking-[0.2em] text-[#D4AF72] uppercase">
                  Creator Giveaway Suite
                </p>
                <h2 className="font-display mt-2 text-3xl font-semibold text-[#F5F0E8] sm:text-4xl">
                  Provably Fair Comment Pickers
                </h2>
              </div>
              <Link
                href="/giveaways/history"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4AF72] hover:underline"
              >
                Inspect Winner Certificates
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2">
              <Card hoverable className="flex flex-col justify-between p-8">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#D4AF72]/40 bg-[#101010] text-[#D4AF72]">
                      <YoutubeIcon className="h-6 w-6" />
                    </div>
                    <Badge>YouTube Data API v3</Badge>
                  </div>
                  <h3 className="font-display mt-6 text-2xl font-semibold text-[#F5F0E8]">
                    YouTube Comment Giveaway
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#929292]">
                    Paste any YouTube video URL, validate the video ID, and
                    import comments with pagination. Automatically deduplicate
                    users, filter by required hashtags or keywords, exclude past
                    winners, and draw via server-side{" "}
                    <code className="text-[#F5F0E8]">crypto.randomInt</code>.
                  </p>
                  <ul className="mt-5 space-y-2 text-xs text-[#F5F0E8]/90">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#D4AF72]" />
                      SHA-256 participant pool snapshot before draw
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#D4AF72]" />
                      Shareable winner certificate &amp; PNG download
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#D4AF72]" />
                      CSV / Sample fallback when API quota is unconfigured
                    </li>
                  </ul>
                </div>
                <div className="mt-8 border-t border-[#303030] pt-5">
                  <Link
                    href="/giveaways/youtube"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#D4AF72] hover:text-[#E5C68E]"
                  >
                    Launch YouTube Picker
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </Card>

              <Card hoverable className="flex flex-col justify-between p-8">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#D4AF72]/40 bg-[#101010] text-[#D4AF72]">
                      <InstagramIcon className="h-6 w-6" />
                    </div>
                    <Badge variant="neutral">Official Meta OAuth + CSV</Badge>
                  </div>
                  <h3 className="font-display mt-6 text-2xl font-semibold text-[#F5F0E8]">
                    Instagram Comment Giveaway
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#929292]">
                    Connect eligible Instagram Professional (Creator &amp;
                    Business) accounts via official Meta OAuth—never scraping or
                    asking for passwords. Select authorized posts, filter
                    duplicates, or use instant CSV/manual import fallback.
                  </p>
                  <ul className="mt-5 space-y-2 text-xs text-[#F5F0E8]/90">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#D4AF72]" />
                      Zero scraping — official Graph API permissions only
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#D4AF72]" />
                      Keyword mention filtering &amp; duplicate removal
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#D4AF72]" />
                      Seamless CSV &amp; bulk paste fallback included
                    </li>
                  </ul>
                </div>
                <div className="mt-8 border-t border-[#303030] pt-5">
                  <Link
                    href="/giveaways/instagram"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#D4AF72] hover:text-[#E5C68E]"
                  >
                    Launch Instagram Picker
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Tournament Showcase: Clash of Clans Flagship + Multi-Game */}
        <section className="border-b border-[#303030] bg-[#131313] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold tracking-[0.2em] text-[#D4AF72] uppercase">
                  Esports Tournament Engine
                </p>
                <h2 className="font-display mt-2 text-3xl font-semibold text-[#F5F0E8] sm:text-4xl">
                  Clash of Clans Flagship &amp; Multi-Game Arena
                </h2>
              </div>
              <Link
                href="/tournaments"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4AF72] hover:underline"
              >
                Explore All Games
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {/* CoC Flagship Banner Card */}
            <Card className="mt-10 border-[#D4AF72]/40 bg-[#191919] p-8 sm:p-10">
              <div className="grid gap-8 lg:grid-cols-3 lg:items-center">
                <div className="lg:col-span-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Badge>Flagship Competitive Ecosystem</Badge>
                    <Badge variant="success">Free Player Entry · Compliant</Badge>
                  </div>
                  <h3 className="font-display mt-4 text-3xl font-semibold text-[#F5F0E8]">
                    Clash of Clans Competitive Hub
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#929292]">
                    Purpose-built for organized{" "}
                    <strong className="text-[#F5F0E8]">Clan vs Clan Wars</strong>{" "}
                    (5v5, 10v10, 15v15, 30v30, Clan Leagues) and{" "}
                    <strong className="text-[#F5F0E8]">Individual 1v1</strong>{" "}
                    Town Hall brackets (TH10–TH18). Track stars, destruction %
                    tie-breakers, war lineups, War Challenge Marketplace posts,
                    and organizer-verified evidence without mixing raw war logs
                    and custom competition points.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      href="/coc"
                      className="inline-flex h-10 items-center gap-2 rounded-md bg-[#D4AF72] px-5 text-sm font-semibold text-[#101010] hover:bg-[#E5C68E]"
                    >
                      Enter CoC Arena
                      <Shield className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/coc?tab=challenges"
                      className="inline-flex h-10 items-center gap-2 rounded-md border border-[#303030] bg-[#101010] px-5 text-sm font-medium text-[#F5F0E8] hover:border-[#D4AF72]"
                    >
                      War Challenge Marketplace
                    </Link>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {[
                    { title: "Clan Wars", sub: "5v5 · 10v10 · 15v15 · 30v30" },
                    { title: "Individual 1v1", sub: "TH10–18 · Bo1 & Bo3" },
                    { title: "War Verification", sub: "Stars + Destruction % Proof" },
                    { title: "Official API + Manual", sub: "Tag Sync & Fallback" },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="rounded-lg border border-[#303030] bg-[#101010] p-4"
                    >
                      <p className="text-xs font-semibold text-[#D4AF72]">
                        {item.title}
                      </p>
                      <p className="mt-1 text-[11px] text-[#929292]">{item.sub}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* Supported Multi-Game Grid */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  name: "BGMI",
                  slug: "bgmi",
                  modes: "Solo · Duo · Squad",
                  detail: "Battle Royale placement + elimination leaderboard.",
                },
                {
                  name: "Free Fire",
                  slug: "free-fire",
                  modes: "Solo · Duo · Squad",
                  detail: "Custom room fixtures & instant kill scoring.",
                },
                {
                  name: "Valorant",
                  slug: "valorant",
                  modes: "5v5 · Bo1 / Bo3",
                  detail: "Knockout brackets, map pools & match verification.",
                },
                {
                  name: "Minecraft",
                  slug: "minecraft",
                  modes: "PvP · Survival · Build",
                  detail: "Configurable duels and judged build competitions.",
                },
              ].map((game) => (
                <Link key={game.slug} href={`/tournaments?game=${game.slug}`}>
                  <Card hoverable className="h-full p-6">
                    <div className="flex items-center justify-between">
                      <Gamepad2 className="h-5 w-5 text-[#D4AF72]" aria-hidden="true" />
                      <span className="text-[11px] font-medium text-[#929292]">
                        {game.modes}
                      </span>
                    </div>
                    <h3 className="font-display mt-4 text-xl font-semibold text-[#F5F0E8]">
                      {game.name}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#929292]">
                      {game.detail}
                    </p>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="border-b border-[#303030] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold tracking-[0.2em] text-[#D4AF72] uppercase">
                Transparent Architecture
              </p>
              <h2 className="font-display mt-2 text-3xl font-semibold text-[#F5F0E8] sm:text-4xl">
                How LuckyArena Operates
              </h2>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                {
                  step: "01",
                  icon: <Sparkles className="h-5 w-5" />,
                  title: "Import or Register",
                  text: "Pull official YouTube/Instagram comments or import via CSV; or register Clash of Clans clans, TH rosters, and esports squads.",
                },
                {
                  step: "02",
                  icon: <Lock className="h-5 w-5" />,
                  title: "Cryptographic Draw or Brackets",
                  text: "Run server-side Node crypto.randomInt draws with SHA-256 pool hashes, or auto-generate Single/Double Elimination & League fixtures.",
                },
                {
                  step: "03",
                  icon: <Award className="h-5 w-5" />,
                  title: "Verify & Crown Champions",
                  text: "Download verifiable giveaway certificates with audit trails, or verify war screenshots & update live clan and player leaderboards.",
                },
              ].map((item) => (
                <Card key={item.step} className="p-7">
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D4AF72]/35 bg-[#101010] text-[#D4AF72]">
                      {item.icon}
                    </span>
                    <span className="font-display text-2xl font-semibold text-[#303030]">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="font-display mt-5 text-xl font-semibold text-[#F5F0E8]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#929292]">
                    {item.text}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="py-20">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <Trophy className="mx-auto h-10 w-10 text-[#D4AF72]" aria-hidden="true" />
            <h2 className="font-display mt-4 text-3xl font-semibold text-[#F5F0E8] sm:text-4xl">
              Step Inside the Arena
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-[#929292]">
              Launch your next creator giveaway or organize a compliant,
              free-to-enter Clash of Clans tournament in minutes.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link
                href="/dashboard"
                className="inline-flex h-11 items-center rounded-md bg-[#D4AF72] px-6 text-sm font-semibold text-[#101010] hover:bg-[#E5C68E]"
              >
                Open Command Dashboard
              </Link>
              <Link
                href="/plans"
                className="inline-flex h-11 items-center rounded-md border border-[#303030] bg-[#191919] px-6 text-sm font-medium text-[#F5F0E8] hover:border-[#D4AF72]"
              >
                View Organizer Plans
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
