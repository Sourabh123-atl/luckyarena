"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  Crown,
  Dice5,
  Disc3,
  Gamepad2,
  GitBranch,
  History,
  Home,
  LayoutDashboard,
  ListOrdered,
  Menu,
  PlusCircle,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  UserCheck,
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
import { InstallAppButton } from "@/components/pwa/PwaInstallControl";
import { useAuth } from "@/components/auth/auth-context";
import { cn } from "@/lib/utils";

interface NavGroup {
  label: string;
  items: Array<{
    href: string;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        href: "/",
        label: "Home",
        icon: <Home className="h-4 w-4" />,
      },
      {
        href: "/dashboard",
        label: "Dashboard",
        icon: <LayoutDashboard className="h-4 w-4" />,
      },
    ],
  },
  {
    label: "Comment Pickers",
    items: [
      {
        href: "/giveaways/youtube",
        label: "YouTube Picker",
        icon: <YoutubeIcon className="h-4 w-4" />,
      },
      {
        href: "/giveaways/instagram",
        label: "Instagram Picker",
        icon: <InstagramIcon className="h-4 w-4" />,
      },
      {
        href: "/giveaways/tiktok",
        label: "TikTok Picker",
        icon: <TikTokIcon className="h-4 w-4" />,
      },
      {
        href: "/giveaways/facebook",
        label: "Facebook Picker",
        icon: <FacebookIcon className="h-4 w-4" />,
      },
      {
        href: "/giveaways/discord",
        label: "Discord Giveaway",
        icon: <DiscordIcon className="h-4 w-4" />,
      },
      {
        href: "/giveaways/manual",
        label: "Manual Entry Picker",
        icon: <Sparkles className="h-4 w-4" />,
      },
      {
        href: "/giveaways/campaigns",
        label: "Verified Campaigns",
        icon: <ShieldCheck className="h-4 w-4" />,
      },
      {
        href: "/giveaways/history",
        label: "Winner History",
        icon: <History className="h-4 w-4" />,
      },
    ],
  },
  {
    label: "Dedicated Game Arenas",
    items: [
      {
        href: "/coc",
        label: "Clash of Clans",
        icon: <Shield className="h-4 w-4" />,
        badge: "Flagship",
      },
      {
        href: "/tournaments?game=bgmi",
        label: "BGMI",
        icon: <Swords className="h-4 w-4" />,
      },
      {
        href: "/games/brawl-stars",
        label: "Brawl Stars",
        icon: <Swords className="h-4 w-4" />,
      },
      {
        href: "/tournaments?game=free-fire",
        label: "Free Fire",
        icon: <Swords className="h-4 w-4" />,
      },
      {
        href: "/games/clash-royale",
        label: "Clash Royale",
        icon: <Crown className="h-4 w-4" />,
      },
      {
        href: "/tournaments?game=valorant",
        label: "Valorant",
        icon: <Swords className="h-4 w-4" />,
      },
      {
        href: "/games",
        label: "All Games Directory",
        icon: <Gamepad2 className="h-4 w-4" />,
      },
    ],
  },
  {
    label: "Tournaments & Community",
    items: [
      {
        href: "/tournaments",
        label: "Explore Tournaments",
        icon: <Trophy className="h-4 w-4" />,
      },
      {
        href: "/tournaments/create",
        label: "Create Tournament",
        icon: <PlusCircle className="h-4 w-4" />,
      },
      {
        href: "/brackets",
        label: "Match Brackets",
        icon: <GitBranch className="h-4 w-4" />,
      },
      {
        href: "/leaderboard",
        label: "Leaderboard",
        icon: <Award className="h-4 w-4" />,
      },
      {
        href: "/community",
        label: "Community & Teams",
        icon: <Users className="h-4 w-4" />,
      },
      {
        href: "/teams",
        label: "My Squads",
        icon: <UserCheck className="h-4 w-4" />,
      },
    ],
  },
  {
    label: "Random Tools",
    items: [
      {
        href: "/tools/wheel",
        label: "Lucky Wheel",
        icon: <Disc3 className="h-4 w-4" />,
      },
      {
        href: "/tools/picker",
        label: "Random Name Picker",
        icon: <Dice5 className="h-4 w-4" />,
      },
      {
        href: "/tools/numbers",
        label: "Number Generator",
        icon: <ListOrdered className="h-4 w-4" />,
      },
    ],
  },
  {
    label: "Platform & Admin",
    items: [
      {
        href: "/plans",
        label: "Organizer Plans",
        icon: <Crown className="h-4 w-4" />,
      },
      {
        href: "/admin",
        label: "Admin & Assets Panel",
        icon: <ShieldCheck className="h-4 w-4" />,
      },
      {
        href: "/admin/fraud",
        label: "Anti-Fraud Dashboard",
        icon: <Shield className="h-4 w-4" />,
      },
      {
        href: "/profile",
        label: "Profile & Settings",
        icon: <Settings className="h-4 w-4" />,
      },
    ],
  },
];

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [openAtPath, setOpenAtPath] = React.useState<string | null>(null);
  const sidebarOpen = openAtPath === pathname;
  const setSidebarOpen = (open: boolean) =>
    setOpenAtPath(open ? pathname : null);

  const navContent = (
    <div className="flex h-full flex-col bg-[#171632]">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#302D55] px-5">
        <BrandLogo />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="rounded-lg p-1.5 text-[#A5A4C4] hover:bg-[#26234A] hover:text-[#F5F5FF] lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav
        aria-label="Platform sidebar"
        className="flex-1 space-y-6 overflow-y-auto px-3 py-5"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 text-[10px] font-semibold tracking-[0.18em] text-[#A5A4C4] uppercase">
              {group.label}
            </p>
            <ul className="mt-2 space-y-1">
              {group.items.map((item) => {
                const isActive = item.href === pathname;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={cn(
                        "flex items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors",
                        isActive
                          ? "border border-[#EC4899]/55 bg-[#22143D] font-semibold text-[#F8F7FF] shadow-[0_6px_18px_-8px_rgba(236,72,153,0.5)]"
                          : "border border-transparent text-[#B4A7D6] hover:bg-[#180E2B] hover:text-[#F8F7FF]"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            "shrink-0",
                            isActive ? "text-[#A78BFA]" : "text-[#A5A4C4]"
                          )}
                          aria-hidden="true"
                        >
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge && (
                        <span className="shrink-0 rounded-full border border-[#8B5CF6]/50 bg-[#6366F1]/20 px-2 py-0.5 text-[9px] font-semibold tracking-wider text-[#A78BFA] uppercase">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-[#302D55] p-4">
        <div className="rounded-xl border border-[#302D55] bg-[#1D1B3B] p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#F5F5FF]">
                {user?.displayName || "Guest Player"}
              </p>
              <p className="truncate text-[11px] text-[#A5A4C4]">
                @{user?.username || "visitor"} · {user?.role || "guest"}
              </p>
            </div>
            <Link
              href={user ? "/profile" : "/login"}
              className="shrink-0 rounded-lg border border-[#302D55] bg-[#171632] px-2.5 py-1.5 text-[11px] font-medium text-[#A78BFA] hover:border-[#6366F1]"
            >
              {user ? "Profile" : "Login"}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-[#100F26] text-[#F5F5FF]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 border-r border-[#302D55] bg-[#171632] lg:block">
        <div className="sticky top-0 h-dvh">{navContent}</div>
      </aside>

      {/* Mobile / Tablet Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#100F26]/80 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85dvw] border-r border-[#302D55] bg-[#171632] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#302D55] bg-[#100F26]/95 backdrop-blur-md">
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation sidebar"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#302D55] bg-[#1D1B3B] text-[#F5F5FF] lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1
                  id="main-content"
                  tabIndex={-1}
                  className="font-display truncate text-lg font-bold tracking-tight text-[#F5F5FF] sm:text-2xl"
                >
                  {title}
                </h1>
                {subtitle && (
                  <p className="truncate text-xs text-[#A5A4C4] sm:text-sm">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {actions}
              <InstallAppButton />
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="mx-auto max-w-6xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
