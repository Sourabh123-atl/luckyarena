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
import { InstagramIcon, YoutubeIcon } from "@/components/ui/brand-icons";
import { BrandLogo } from "./BrandLogo";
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
        href: "/dashboard",
        label: "Dashboard",
        icon: <LayoutDashboard className="h-4 w-4" />,
      },
    ],
  },
  {
    label: "Giveaways",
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
        href: "/giveaways/manual",
        label: "Manual Giveaway",
        icon: <Sparkles className="h-4 w-4" />,
      },
      {
        href: "/giveaways/history",
        label: "Winner History",
        icon: <History className="h-4 w-4" />,
      },
    ],
  },
  {
    label: "Clash of Clans (Flagship)",
    items: [
      {
        href: "/coc",
        label: "CoC Hub & Overview",
        icon: <Shield className="h-4 w-4" />,
        badge: "Flagship",
      },
      {
        href: "/coc?tab=cvc",
        label: "Clan vs Clan Wars",
        icon: <Swords className="h-4 w-4" />,
      },
      {
        href: "/coc?tab=1v1",
        label: "Individual 1v1",
        icon: <UserCheck className="h-4 w-4" />,
      },
      {
        href: "/coc?tab=clans",
        label: "Clan Directory",
        icon: <Users className="h-4 w-4" />,
      },
      {
        href: "/coc?tab=players",
        label: "Player Directory",
        icon: <Award className="h-4 w-4" />,
      },
      {
        href: "/coc?tab=rankings",
        label: "Rankings & Hall of Fame",
        icon: <Crown className="h-4 w-4" />,
      },
    ],
  },
  {
    label: "Multi-Game Esports",
    items: [
      {
        href: "/tournaments",
        label: "Explore Tournaments",
        icon: <Gamepad2 className="h-4 w-4" />,
      },
      {
        href: "/tournaments/create",
        label: "Create Tournament",
        icon: <PlusCircle className="h-4 w-4" />,
      },
      {
        href: "/teams",
        label: "My Teams",
        icon: <Users className="h-4 w-4" />,
      },
      {
        href: "/brackets",
        label: "Match Brackets",
        icon: <GitBranch className="h-4 w-4" />,
      },
      {
        href: "/leaderboard",
        label: "Leaderboard",
        icon: <Trophy className="h-4 w-4" />,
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
    label: "Platform",
    items: [
      {
        href: "/plans",
        label: "Organizer Plans",
        icon: <Crown className="h-4 w-4" />,
      },
      {
        href: "/admin",
        label: "Admin Panel",
        icon: <ShieldCheck className="h-4 w-4" />,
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
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-[#303030] px-5">
        <BrandLogo />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="rounded p-1 text-[#929292] hover:text-[#F5F0E8] lg:hidden"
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
            <p className="px-3 text-[10px] font-semibold tracking-[0.18em] text-[#929292] uppercase">
              {group.label}
            </p>
            <ul className="mt-2 space-y-1">
              {group.items.map((item) => {
                const baseHref = item.href.split("?")[0];
                const isActive =
                  item.href === pathname ||
                  (baseHref !== "/coc" &&
                    pathname === baseHref &&
                    !item.href.includes("?"));
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={cn(
                        "flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors",
                        isActive
                          ? "border border-[#D4AF72]/40 bg-[#D4AF72]/10 font-medium text-[#D4AF72]"
                          : "border border-transparent text-[#F5F0E8]/80 hover:bg-[#191919] hover:text-[#F5F0E8]"
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            isActive ? "text-[#D4AF72]" : "text-[#929292]"
                          )}
                          aria-hidden="true"
                        >
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                      </span>
                      {item.badge && (
                        <span className="rounded-full border border-[#D4AF72]/40 bg-[#D4AF72]/10 px-2 py-0.5 text-[9px] font-semibold tracking-wider text-[#D4AF72] uppercase">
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

      <div className="border-t border-[#303030] p-4">
        <div className="rounded-lg border border-[#303030] bg-[#141414] p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#F5F0E8]">
                {user?.displayName || "Guest"}
              </p>
              <p className="truncate text-[11px] text-[#929292]">
                @{user?.username || "visitor"} · {user?.role || "guest"}
              </p>
            </div>
            <Link
              href={user ? "/profile" : "/login"}
              className="rounded border border-[#303030] px-2.5 py-1 text-[11px] text-[#D4AF72] hover:border-[#D4AF72]"
            >
              {user ? "Profile" : "Sign In"}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#101010] text-[#F5F0E8]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 border-r border-[#303030] bg-[#121212] lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 border-r border-[#303030] bg-[#121212]">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#303030] bg-[#101010]/95 backdrop-blur-sm">
          <div className="flex min-h-16 items-center justify-between gap-4 px-4 py-3 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation sidebar"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#303030] bg-[#191919] text-[#F5F0E8] lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1
                  id="main-content"
                  tabIndex={-1}
                  className="font-display truncate text-xl font-semibold tracking-tight text-[#F5F0E8] sm:text-2xl"
                >
                  {title}
                </h1>
                {subtitle && (
                  <p className="truncate text-xs text-[#929292] sm:text-sm">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            {actions && (
              <div className="flex shrink-0 items-center gap-2.5">{actions}</div>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <div className="mx-auto max-w-6xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
