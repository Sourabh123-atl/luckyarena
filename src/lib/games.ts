import type { GameConfig, SiteAssets } from "./types";

export const DEFAULT_HERO_BANNER_URL = "/images/hero-arena.jpg";
export const DEFAULT_HERO_HEADLINE = "YOUR LUCK. YOUR ARENA. YOUR MOMENT.";
export const DEFAULT_HERO_SUBTITLE =
  "Discover giveaways, compete in tournaments and join gaming communities.";

export const DEFAULT_GAMES: GameConfig[] = [
  {
    slug: "clash-of-clans",
    name: "Clash of Clans",
    tagline: "Clan Wars · 1v1 · Town Hall Divisions",
    description:
      "Flagship competitive ecosystem for 5v5, 10v10, 15v15, 30v30 Clan Wars, TH10–18 1v1 duels, and War Challenge matchmaking.",
    modes: "5v5 · 10v10 · 15v15 · 30v30 · 1v1",
    bannerUrl: "/images/games/clash-of-clans.jpg",
    accentColor: "#F59E0B",
    route: "/coc",
    isFlagship: true,
    isTrending: true,
  },
  {
    slug: "bgmi",
    name: "BGMI",
    tagline: "Battle Royale · Squad & Duo Lobbies",
    description:
      "Custom Erangel & Miramar rooms with official placement + elimination scoring.",
    modes: "Solo · Duo · Squad",
    bannerUrl: "/images/games/bgmi.jpg",
    accentColor: "#EA580C",
    route: "/tournaments?game=bgmi",
    isTrending: true,
  },
  {
    slug: "brawl-stars",
    name: "Brawl Stars",
    tagline: "Solo Showdown · 3v3 Team Battles",
    description:
      "High-velocity 3v3 Gem Grab, Brawl Ball, and Solo Showdown brackets with automated seeding and live rankings.",
    modes: "Solo · Duo · 3v3 Team",
    bannerUrl: "/images/games/brawl-stars.jpg",
    accentColor: "#0EA5E9",
    route: "/games/brawl-stars",
    isTrending: true,
  },
  {
    slug: "free-fire",
    name: "Free Fire",
    tagline: "Custom Rooms · Clash Squad",
    description:
      "Bermuda & Purgatory squad cups plus fast Clash Squad knockout brackets.",
    modes: "Solo · Duo · Squad",
    bannerUrl: "/images/games/free-fire.jpg",
    accentColor: "#EF4444",
    route: "/tournaments?game=free-fire",
    isTrending: true,
  },
  {
    slug: "clash-royale",
    name: "Clash Royale",
    tagline: "1v1 Arena · Crown Brackets",
    description:
      "Royal Arena 1v1 Best-of-3 & Best-of-5 cups, deck-lock Swiss rounds, and verified crown leaderboards.",
    modes: "1v1 · Bo3 · League",
    bannerUrl: "/images/games/clash-royale.jpg",
    accentColor: "#3B82F6",
    route: "/games/clash-royale",
    isTrending: true,
  },
  {
    slug: "valorant",
    name: "Valorant",
    tagline: "5v5 Tactical · Map Vetoes",
    description:
      "Competitive 5v5 single and double elimination brackets with verified match proof.",
    modes: "5v5 · Bo1 / Bo3",
    bannerUrl: "/images/games/valorant.jpg",
    accentColor: "#E11D48",
    route: "/tournaments?game=valorant",
    isTrending: true,
  },
];

export function createDefaultSiteAssets(): SiteAssets {
  const gameArtworks: Record<string, string> = {};
  for (const g of DEFAULT_GAMES) {
    gameArtworks[g.slug] = g.bannerUrl;
  }
  return {
    heroBannerUrl: DEFAULT_HERO_BANNER_URL,
    heroHeadline: DEFAULT_HERO_HEADLINE,
    heroSubtitle: DEFAULT_HERO_SUBTITLE,
    gameArtworks,
  };
}

export function getMergedGames(
  siteAssets?: SiteAssets,
  customGames: GameConfig[] = []
): GameConfig[] {
  const artworks = siteAssets?.gameArtworks || {};
  const defaults = DEFAULT_GAMES.map((g) => ({
    ...g,
    bannerUrl: artworks[g.slug] || g.bannerUrl,
  }));
  const extras = customGames.map((cg) => ({
    ...cg,
    bannerUrl: artworks[cg.slug] || cg.bannerUrl || "/images/games/clash-of-clans.jpg",
    route: cg.route || `/tournaments?game=${encodeURIComponent(cg.slug)}`,
  }));
  return [...defaults, ...extras];
}

export function getGameBanner(
  slug: string,
  siteAssets?: SiteAssets,
  customGames: GameConfig[] = []
): string {
  const matched = getMergedGames(siteAssets, customGames).find((g) => g.slug === slug);
  if (matched?.bannerUrl) return matched.bannerUrl;
  return siteAssets?.gameArtworks?.[slug] || "/images/games/clash-of-clans.jpg";
}
