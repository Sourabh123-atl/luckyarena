"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gamepad2, Home, Sparkles, Trophy, User } from "lucide-react";
import { cn } from "@/lib/utils";

const MOBILE_TABS = [
  {
    href: "/",
    label: "Home",
    icon: Home,
    match: (p: string) => p === "/",
  },
  {
    href: "/giveaways/youtube",
    label: "Giveaways",
    icon: Sparkles,
    match: (p: string) => p.startsWith("/giveaways") || p.startsWith("/tools"),
  },
  {
    href: "/games",
    label: "Games",
    icon: Gamepad2,
    match: (p: string) =>
      p.startsWith("/games") ||
      p.startsWith("/coc") ||
      p.startsWith("/tournaments"),
  },
  {
    href: "/leaderboard",
    label: "Rank",
    icon: Trophy,
    match: (p: string) => p.startsWith("/leaderboard") || p.startsWith("/winners"),
  },
  {
    href: "/profile",
    label: "Profile",
    icon: User,
    match: (p: string) =>
      p.startsWith("/profile") ||
      p.startsWith("/dashboard") ||
      p.startsWith("/login") ||
      p.startsWith("/signup"),
  },
];

function MobileBottomNavInner() {
  const pathname = usePathname() || "/";

  return (
    <nav
      aria-label="Mobile App Navigation"
      className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#242C4A] bg-[#101426]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {MOBILE_TABS.map((tab) => {
          const active = tab.match(pathname);
          const Icon = tab.icon;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-15 flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors",
                  active
                    ? "text-[#22D3EE]"
                    : "text-[#A5AEC8] hover:text-[#F8FAFC]"
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#22D3EE] to-[#EC4899]"
                  />
                )}
                <span
                  className={cn(
                    "flex h-7 w-10 items-center justify-center rounded-xl transition-colors",
                    active ? "bg-[#8B5CF6]/20 text-[#22D3EE]" : ""
                  )}
                >
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span>{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MobileBottomNav() {
  return (
    <Suspense fallback={null}>
      <MobileBottomNavInner />
    </Suspense>
  );
}
