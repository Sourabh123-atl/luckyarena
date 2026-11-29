"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, Shield, Trophy, X } from "lucide-react";
import { InstagramIcon, YoutubeIcon } from "@/components/ui/brand-icons";
import { BrandLogo } from "./BrandLogo";
import { useAuth } from "@/components/auth/auth-context";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#303030] bg-[#101010]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <BrandLogo />

        <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
          <div className="group relative">
            <button
              type="button"
              className="flex items-center gap-1 py-2 text-sm font-medium text-[#F5F0E8]/90 transition-colors hover:text-[#D4AF72]"
            >
              Giveaways
              <ChevronDown className="h-3.5 w-3.5 text-[#929292]" aria-hidden="true" />
            </button>
            <div className="invisible absolute top-full left-0 w-64 pt-2 opacity-0 transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
              <div className="rounded-xl border border-[#303030] bg-[#191919] p-2 shadow-2xl">
                <Link
                  href="/giveaways/youtube"
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#F5F0E8] hover:bg-[#101010] hover:text-[#D4AF72]"
                >
                  <YoutubeIcon className="h-4 w-4 text-[#D4AF72]" />
                  <span>YouTube Comment Picker</span>
                </Link>
                <Link
                  href="/giveaways/instagram"
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#F5F0E8] hover:bg-[#101010] hover:text-[#D4AF72]"
                >
                  <InstagramIcon className="h-4 w-4 text-[#D4AF72]" />
                  <span>Instagram Comment Picker</span>
                </Link>
                <Link
                  href="/giveaways/manual"
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#F5F0E8] hover:bg-[#101010] hover:text-[#D4AF72]"
                >
                  <Trophy className="h-4 w-4 text-[#D4AF72]" aria-hidden="true" />
                  <span>Manual / CSV Giveaway</span>
                </Link>
                <Link
                  href="/giveaways/history"
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#929292] hover:bg-[#101010] hover:text-[#F5F0E8]"
                >
                  <span>Verified Winner History</span>
                </Link>
              </div>
            </div>
          </div>

          <div className="group relative">
            <button
              type="button"
              className="flex items-center gap-1 py-2 text-sm font-medium text-[#F5F0E8]/90 transition-colors hover:text-[#D4AF72]"
            >
              Esports
              <ChevronDown className="h-3.5 w-3.5 text-[#929292]" aria-hidden="true" />
            </button>
            <div className="invisible absolute top-full left-0 w-72 pt-2 opacity-0 transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
              <div className="rounded-xl border border-[#303030] bg-[#191919] p-2 shadow-2xl">
                <Link
                  href="/coc"
                  className="flex items-center justify-between rounded-lg border border-[#D4AF72]/30 bg-[#D4AF72]/5 px-3 py-2.5 text-sm font-medium text-[#F5F0E8] hover:border-[#D4AF72]/70"
                >
                  <span className="flex items-center gap-2.5">
                    <Shield className="h-4 w-4 text-[#D4AF72]" aria-hidden="true" />
                    Clash of Clans Arena
                  </span>
                  <span className="text-[10px] tracking-wider text-[#D4AF72] uppercase">
                    Flagship
                  </span>
                </Link>
                <div className="my-1.5 h-px bg-[#303030]" />
                <Link
                  href="/tournaments?game=bgmi"
                  className="block rounded-lg px-3 py-2 text-sm text-[#F5F0E8] hover:bg-[#101010] hover:text-[#D4AF72]"
                >
                  BGMI · Solo / Duo / Squad
                </Link>
                <Link
                  href="/tournaments?game=free-fire"
                  className="block rounded-lg px-3 py-2 text-sm text-[#F5F0E8] hover:bg-[#101010] hover:text-[#D4AF72]"
                >
                  Free Fire · Battle Royale
                </Link>
                <Link
                  href="/tournaments?game=valorant"
                  className="block rounded-lg px-3 py-2 text-sm text-[#F5F0E8] hover:bg-[#101010] hover:text-[#D4AF72]"
                >
                  Valorant · 5v5 Brackets
                </Link>
                <Link
                  href="/tournaments?game=minecraft"
                  className="block rounded-lg px-3 py-2 text-sm text-[#F5F0E8] hover:bg-[#101010] hover:text-[#D4AF72]"
                >
                  Minecraft · PvP & Build
                </Link>
              </div>
            </div>
          </div>

          <Link
            href="/tools/wheel"
            className={cn(
              "text-sm font-medium transition-colors hover:text-[#D4AF72]",
              pathname?.startsWith("/tools") ? "text-[#D4AF72]" : "text-[#F5F0E8]/90"
            )}
          >
            Random Tools
          </Link>
          <Link
            href="/plans"
            className={cn(
              "text-sm font-medium transition-colors hover:text-[#D4AF72]",
              pathname === "/plans" ? "text-[#D4AF72]" : "text-[#F5F0E8]/90"
            )}
          >
            Organizer Plans
          </Link>
          <Link
            href="/about"
            className={cn(
              "text-sm font-medium transition-colors hover:text-[#D4AF72]",
              pathname === "/about" ? "text-[#D4AF72]" : "text-[#F5F0E8]/90"
            )}
          >
            About
          </Link>
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {user ? (
            <Link
              href="/dashboard"
              className="inline-flex h-10 items-center gap-2 rounded-md border border-[#D4AF72]/50 bg-[#191919] px-4 text-sm font-medium text-[#F5F0E8] transition-colors hover:border-[#D4AF72] hover:text-[#D4AF72]"
            >
              <span>Dashboard</span>
              <span className="rounded bg-[#D4AF72]/15 px-1.5 py-0.5 text-[10px] text-[#D4AF72] uppercase">
                {user.role}
              </span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-md border border-[#303030] px-4 text-sm font-medium text-[#F5F0E8] hover:border-[#D4AF72]"
            >
              Sign In
            </Link>
          )}
          <Link
            href="/giveaways/youtube"
            className="inline-flex h-10 items-center rounded-md bg-[#D4AF72] px-4 text-sm font-semibold text-[#101010] transition-colors hover:bg-[#E5C68E]"
          >
            Start Giveaway
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#303030] bg-[#191919] text-[#F5F0E8] lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#303030] bg-[#141414] px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-2">
            <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm font-medium text-[#D4AF72] hover:bg-[#191919]">
              Dashboard
            </Link>
            <Link href="/giveaways/youtube" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm text-[#F5F0E8] hover:bg-[#191919]">
              YouTube Comment Picker
            </Link>
            <Link href="/giveaways/instagram" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm text-[#F5F0E8] hover:bg-[#191919]">
              Instagram Comment Picker
            </Link>
            <Link href="/coc" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm font-medium text-[#F5F0E8] hover:bg-[#191919]">
              Clash of Clans (Flagship)
            </Link>
            <Link href="/tournaments" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm text-[#F5F0E8] hover:bg-[#191919]">
              Explore Multi-Game Tournaments
            </Link>
            <Link href="/tools/wheel" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm text-[#F5F0E8] hover:bg-[#191919]">
              Random Tools & Wheel
            </Link>
            <Link href="/profile" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm text-[#929292] hover:bg-[#191919]">
              Profile & Settings
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
