"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  Crown,
  Gamepad2,
  Home,
  LayoutDashboard,
  Menu,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
} from "lucide-react";
import {
  DiscordIcon,
  FacebookIcon,
  InstagramIcon,
  TikTokIcon,
  YoutubeIcon,
} from "@/components/ui/brand-icons";
import { BrandLogo } from "./BrandLogo";
import { ThemeToggle } from "./ThemeToggle";
import { NotificationBell } from "./NotificationBell";
import { InstallAppButton } from "@/components/pwa/PwaInstallControl";
import { useAuth } from "@/components/auth/auth-context";
import { cn } from "@/lib/utils";

const GAME_LINKS = [
  { href: "/coc", label: "Clash of Clans", badge: "Flagship" },
  { href: "/games/brawl-stars", label: "Brawl Stars" },
  { href: "/games/hay-day", label: "Hay Day" },
  { href: "/games/clash-royale", label: "Clash Royale" },
  { href: "/tournaments?game=bgmi", label: "BGMI" },
  { href: "/tournaments?game=free-fire", label: "Free Fire" },
  { href: "/tournaments?game=valorant", label: "Valorant" },
  { href: "/tournaments?game=minecraft", label: "Minecraft" },
  { href: "/games", label: "All Games & Custom" },
];

export function Navbar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [openAtPath, setOpenAtPath] = React.useState<string | null>(null);
  const mobileOpen = openAtPath === pathname;
  const setMobileOpen = (updater: boolean | ((prev: boolean) => boolean)) => {
    const next = typeof updater === "function" ? updater(mobileOpen) : updater;
    setOpenAtPath(next ? pathname : null);
  };

  const navLinkClass = (active: boolean) =>
    cn(
      "inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors xl:px-2.5 xl:text-[13px] 2xl:gap-1.5 2xl:px-3 2xl:text-sm",
      active
        ? "bg-[#26234A] text-[#F5F5FF] ring-1 ring-[#6366F1]/50"
        : "text-[#A5A4C4] hover:bg-[#1D1B3B] hover:text-[#F5F5FF]"
    );

  return (
    <header className="sticky top-0 z-40 border-b border-[#302D55] bg-[#100F26]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-6">
        <BrandLogo />

        {/* Desktop Primary Navigation (1024px+) */}
        <nav aria-label="Primary" className="hidden items-center gap-0.5 lg:flex xl:gap-1">
          <Link
            href="/"
            aria-current={pathname === "/" ? "page" : undefined}
            className={navLinkClass(pathname === "/")}
          >
            <Home className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
            Home
          </Link>

          <div className="group relative">
            <Link
              href="/giveaways/youtube"
              aria-current={pathname?.startsWith("/giveaways") ? "page" : undefined}
              className={navLinkClass(Boolean(pathname?.startsWith("/giveaways")))}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
              Giveaways
              <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
            </Link>
            <div className="invisible absolute top-full left-0 w-68 pt-2 opacity-0 transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
              <div className="rounded-2xl border border-[#302D55] bg-[#171632] p-2 shadow-[0_20px_50px_-12px_rgba(16,15,38,0.95)]">
                <Link
                  href="/giveaways/youtube"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#F5F5FF] hover:bg-[#26234A]"
                >
                  <YoutubeIcon className="h-4 w-4 text-red-400" />
                  <span>YouTube Comment Picker</span>
                </Link>
                <Link
                  href="/giveaways/instagram"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#F5F5FF] hover:bg-[#26234A]"
                >
                  <InstagramIcon className="h-4 w-4 text-pink-400" />
                  <span>Instagram Comment Picker</span>
                </Link>
                <Link
                  href="/giveaways/tiktok"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#F5F5FF] hover:bg-[#26234A]"
                >
                  <TikTokIcon className="h-4 w-4 text-cyan-300" />
                  <span>TikTok Comment Picker</span>
                </Link>
                <Link
                  href="/giveaways/facebook"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#F5F5FF] hover:bg-[#26234A]"
                >
                  <FacebookIcon className="h-4 w-4 text-blue-400" />
                  <span>Facebook Comment Picker</span>
                </Link>
                <Link
                  href="/giveaways/discord"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#F5F5FF] hover:bg-[#26234A]"
                >
                  <DiscordIcon className="h-4 w-4 text-indigo-400" />
                  <span>Discord Giveaway &amp; Guess</span>
                </Link>
                <Link
                  href="/giveaways/manual"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#F5F5FF] hover:bg-[#26234A]"
                >
                  <Trophy className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
                  <span>Manual Entry / CSV Picker</span>
                </Link>
                <Link
                  href="/giveaways/campaigns"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#F5F5FF] hover:bg-[#26234A]"
                >
                  <Shield className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <span>Verified Giveaway Campaigns</span>
                </Link>
                <div className="my-1.5 h-px bg-[#302D55]" />
                <Link
                  href="/giveaways/history"
                  className="flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-[#A5A4C4] hover:bg-[#26234A] hover:text-[#F5F5FF]"
                >
                  <Crown className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
                  <span>Winner Reveal & History</span>
                </Link>
              </div>
            </div>
          </div>

          <div className="group relative">
            <Link
              href="/tournaments"
              aria-current={
                pathname?.startsWith("/tournaments") || pathname === "/coc"
                  ? "page"
                  : undefined
              }
              className={navLinkClass(
                Boolean(
                  pathname?.startsWith("/tournaments") ||
                    pathname === "/coc" ||
                    pathname === "/brackets"
                )
              )}
            >
              <Swords className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
              Tournaments
              <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
            </Link>
            <div className="invisible absolute top-full left-0 w-72 pt-2 opacity-0 transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
              <div className="rounded-2xl border border-[#302D55] bg-[#171632] p-2 shadow-[0_20px_50px_-12px_rgba(16,15,38,0.95)]">
                <Link
                  href="/coc"
                  className="flex items-center justify-between rounded-xl border border-[#6366F1]/40 bg-[#1D1B3B] px-3 py-2.5 text-sm font-semibold text-[#F5F5FF] hover:border-[#8B5CF6] hover:bg-[#26234A]"
                >
                  <span className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
                    Clash of Clans Arena
                  </span>
                  <span className="rounded-full bg-[#6366F1]/25 px-2 py-0.5 text-[10px] font-semibold text-[#A78BFA] uppercase">
                    Flagship
                  </span>
                </Link>
                <div className="my-1.5 h-px bg-[#302D55]" />
                <Link
                  href="/tournaments"
                  className="block rounded-xl px-3 py-2 text-sm text-[#F5F5FF] hover:bg-[#26234A]"
                >
                  All Gaming Tournaments
                </Link>
                <Link
                  href="/tournaments/create"
                  className="block rounded-xl px-3 py-2 text-sm text-[#F5F5FF] hover:bg-[#26234A]"
                >
                  Create Tournament
                </Link>
                <Link
                  href="/brackets"
                  className="block rounded-xl px-3 py-2 text-sm text-[#A5A4C4] hover:bg-[#26234A] hover:text-[#F5F5FF]"
                >
                  Live Match Brackets
                </Link>
              </div>
            </div>
          </div>

          <div className="group relative">
            <Link
              href="/games"
              aria-current={pathname?.startsWith("/games") ? "page" : undefined}
              className={navLinkClass(Boolean(pathname?.startsWith("/games")))}
            >
              <Gamepad2 className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
              Games
              <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
            </Link>
            <div className="invisible absolute top-full left-0 w-64 pt-2 opacity-0 transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
              <div className="rounded-2xl border border-[#302D55] bg-[#171632] p-2 shadow-[0_20px_50px_-12px_rgba(16,15,38,0.95)]">
                {GAME_LINKS.map((g) => (
                  <Link
                    key={g.href}
                    href={g.href}
                    className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-[#F5F5FF] hover:bg-[#26234A]"
                  >
                    <span>{g.label}</span>
                    {g.badge && (
                      <span className="rounded-full bg-[#6366F1]/25 px-2 py-0.5 text-[10px] font-semibold text-[#A78BFA] uppercase">
                        {g.badge}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <Link
            href="/leaderboard"
            aria-current={pathname === "/leaderboard" ? "page" : undefined}
            className={navLinkClass(pathname === "/leaderboard")}
          >
            <Trophy className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
            Leaderboard
          </Link>

          <Link
            href="/community"
            aria-current={pathname === "/community" ? "page" : undefined}
            className={navLinkClass(pathname === "/community")}
          >
            <Users className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
            Community
          </Link>
        </nav>

        {/* Desktop Auth Actions */}
        <div className="hidden shrink-0 items-center gap-1.5 lg:flex xl:gap-2">
          <InstallAppButton />
          <NotificationBell />
          <ThemeToggle compact />
          {user ? (
            <>
              <Link
                href="/dashboard"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#302D55] bg-[#1D1B3B] px-2.5 text-xs font-medium text-[#F5F5FF] transition-colors hover:border-[#6366F1] hover:bg-[#26234A] xl:px-3 2xl:h-10 2xl:px-4 2xl:text-sm"
              >
                <LayoutDashboard className="h-3.5 w-3.5 text-[#A78BFA] 2xl:h-4 2xl:w-4" aria-hidden="true" />
                <span>Dashboard</span>
                <span className="hidden rounded-md bg-[#6366F1]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#A78BFA] uppercase 2xl:inline">
                  {user.role}
                </span>
              </Link>
              <Link
                href="/profile"
                className="inline-flex h-9 max-w-[92px] items-center rounded-xl bg-[#6366F1] px-2.5 text-xs font-semibold text-[#F5F5FF] hover:bg-[#5558E6] xl:max-w-[120px] xl:px-3 2xl:h-10 2xl:max-w-[150px] 2xl:px-4 2xl:text-sm"
              >
                <span className="truncate">@{user.username}</span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-9 items-center rounded-xl border border-[#302D55] bg-[#171632] px-3 text-xs font-medium text-[#F5F5FF] transition-colors hover:border-[#6366F1] hover:bg-[#26234A] xl:px-3.5 2xl:h-10 2xl:px-4 2xl:text-sm"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-9 items-center rounded-xl bg-[#6366F1] px-3 text-xs font-semibold text-[#F5F5FF] transition-colors hover:bg-[#5558E6] xl:px-3.5 2xl:h-10 2xl:px-4 2xl:text-sm"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        {/* Mobile / Tablet Compact Controls */}
        <div className="flex items-center gap-2 lg:hidden">
          <InstallAppButton compact />
          <NotificationBell />
          <ThemeToggle compact />
          {!user && (
            <Link
              href="/login"
              className="hidden h-9 items-center rounded-lg border border-[#302D55] bg-[#171632] px-3 text-xs font-medium text-[#F5F5FF] sm:inline-flex"
            >
              Login
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#302D55] bg-[#1D1B3B] text-[#F5F5FF] transition-colors hover:border-[#6366F1]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer (<1024px) */}
      {mobileOpen && (
        <div className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-[#302D55] bg-[#171632] px-4 py-5 lg:hidden">
          <div className="mx-auto max-w-2xl space-y-5">
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/"
                className="flex items-center gap-2 rounded-xl border border-[#302D55] bg-[#1D1B3B] px-3.5 py-2.5 text-sm font-medium text-[#F5F5FF]"
              >
                <Home className="h-4 w-4 text-[#A78BFA]" />
                Home
              </Link>
              <Link
                href="/tournaments"
                className="flex items-center gap-2 rounded-xl border border-[#302D55] bg-[#1D1B3B] px-3.5 py-2.5 text-sm font-medium text-[#F5F5FF]"
              >
                <Swords className="h-4 w-4 text-[#A78BFA]" />
                Tournaments
              </Link>
              <Link
                href="/leaderboard"
                className="flex items-center gap-2 rounded-xl border border-[#302D55] bg-[#1D1B3B] px-3.5 py-2.5 text-sm font-medium text-[#F5F5FF]"
              >
                <Trophy className="h-4 w-4 text-[#A78BFA]" />
                Leaderboard
              </Link>
              <Link
                href="/community"
                className="flex items-center gap-2 rounded-xl border border-[#302D55] bg-[#1D1B3B] px-3.5 py-2.5 text-sm font-medium text-[#F5F5FF]"
              >
                <Users className="h-4 w-4 text-[#A78BFA]" />
                Community
              </Link>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-[#A5A4C4] uppercase">
                Random Comment Pickers
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <Link
                  href="/giveaways/youtube"
                  className="flex items-center gap-2.5 rounded-xl bg-[#1D1B3B] px-3.5 py-2.5 text-sm text-[#F5F5FF]"
                >
                  <YoutubeIcon className="h-4 w-4 text-red-400" />
                  YouTube Picker
                </Link>
                <Link
                  href="/giveaways/instagram"
                  className="flex items-center gap-2.5 rounded-xl bg-[#1D1B3B] px-3.5 py-2.5 text-sm text-[#F5F5FF]"
                >
                  <InstagramIcon className="h-4 w-4 text-pink-400" />
                  Instagram Picker
                </Link>
                <Link
                  href="/giveaways/tiktok"
                  className="flex items-center gap-2.5 rounded-xl bg-[#1D1B3B] px-3.5 py-2.5 text-sm text-[#F5F5FF]"
                >
                  <TikTokIcon className="h-4 w-4 text-cyan-300" />
                  TikTok Picker
                </Link>
                <Link
                  href="/giveaways/facebook"
                  className="flex items-center gap-2.5 rounded-xl bg-[#1D1B3B] px-3.5 py-2.5 text-sm text-[#F5F5FF]"
                >
                  <FacebookIcon className="h-4 w-4 text-blue-400" />
                  Facebook Picker
                </Link>
                <Link
                  href="/giveaways/discord"
                  className="flex items-center gap-2.5 rounded-xl bg-[#1D1B3B] px-3.5 py-2.5 text-sm text-[#F5F5FF]"
                >
                  <DiscordIcon className="h-4 w-4 text-indigo-400" />
                  Discord Giveaway &amp; Games
                </Link>
                <Link
                  href="/giveaways/manual"
                  className="flex items-center gap-2.5 rounded-xl bg-[#1D1B3B] px-3.5 py-2.5 text-sm text-[#F5F5FF]"
                >
                  <Sparkles className="h-4 w-4 text-[#A78BFA]" />
                  Manual Entry Picker
                </Link>
                <Link
                  href="/giveaways/history"
                  className="flex items-center gap-2.5 rounded-xl bg-[#1D1B3B] px-3.5 py-2.5 text-sm text-[#A78BFA]"
                >
                  <Crown className="h-4 w-4" />
                  Winner History
                </Link>
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-[#A5A4C4] uppercase">
                Games & Arenas
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {GAME_LINKS.map((g) => (
                  <Link
                    key={g.href}
                    href={g.href}
                    className="rounded-xl border border-[#302D55] bg-[#1D1B3B] px-3 py-2 text-xs font-medium text-[#F5F5FF]"
                  >
                    {g.label}
                  </Link>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 border-t border-[#302D55] pt-4">
              {user ? (
                <>
                  <Link
                    href="/dashboard"
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-[#302D55] bg-[#1D1B3B] text-sm font-medium text-[#F5F5FF]"
                  >
                    Dashboard
                  </Link>
                  <Link
                    href="/profile"
                    className="inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-sm font-semibold text-[#F5F5FF]"
                  >
                    Profile
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-[#302D55] bg-[#1D1B3B] text-sm font-medium text-[#F5F5FF]"
                  >
                    Login
                  </Link>
                  <Link
                    href="/signup"
                    className="inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-sm font-semibold text-[#F5F5FF]"
                  >
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
