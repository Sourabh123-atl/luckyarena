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
    accentColor: "#8B5CF6",
    route: "/coc",
    isFlagship: true,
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
    accentColor: "#A78BFA",
    route: "/games/brawl-stars",
    isTrending: true,
  },
  {
    slug: "hay-day",
    name: "Hay Day",
    tagline: "Community Events · Seasonal Challenges",
    description:
      "Cozy neighborhood Derby challenges, seasonal harvest events, and community leaderboard milestones.",
    modes: "Community · Derby · Seasonal",
    bannerUrl: "/images/games/hay-day.jpg",
    accentColor: "#38BDF8",
    route: "/games/hay-day",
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
    accentColor: "#6366F1",
    route: "/games/clash-royale",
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
    accentColor: "#00E5FF",
    route: "/tournaments?game=bgmi",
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
    accentColor: "#FF3CAC",
    route: "/tournaments?game=free-fire",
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
    accentColor: "#FF3CAC",
    route: "/tournaments?game=valorant",
    isTrending: true,
  },
  {
    slug: "cod-mobile",
    name: "COD Mobile",
    tagline: "5v5 Search & Destroy · Battle Royale",
    description:
      "Ranked Search & Destroy 5v5 eliminations and custom Battle Royale squad drops.",
    modes: "5v5 S&D · BR Squad",
    bannerUrl: "/images/games/cod-mobile.jpg",
    accentColor: "#00E5FF",
    route: "/tournaments?game=cod-mobile",
    isTrending: true,
  },
  {
    slug: "minecraft",
    name: "Minecraft",
    tagline: "PvP Duels · Build Battles",
    description:
      "Timed creative citadel build battles and 1v1 survival PvP elimination brackets.",
    modes: "Solo · Build · PvP",
    bannerUrl: "/images/games/minecraft.jpg",
    accentColor: "#8B5CF6",
    route: "/tournaments?game=minecraft",
    isTrending: true,
  },
  {
    slug: "roblox",
    name: "Roblox",
    tagline: "Community Obby · BedWars & Showdowns",
    description:
      "Creator-hosted Roblox tournaments, BedWars squad cups, and custom event drops.",
    modes: "Squad · Solo · Events",
    bannerUrl: "/images/games/roblox.jpg",
    accentColor: "#00E5FF",
    route: "/tournaments?game=roblox",
    isTrending: true,
  },
  {
    slug: "genshin-impact",
    name: "Genshin Impact",
    tagline: "Abyss Speedruns · Co-op Domains",
    description:
      "Spiral Abyss time-attack speedruns, Boss Rush showcases, and Blessings giveaways.",
    modes: "Solo · Co-op Speedrun",
    bannerUrl: "/images/games/genshin-impact.jpg",
    accentColor: "#8B5CF6",
    route: "/tournaments?game=genshin-impact",
    isTrending: true,
  },
  {
    slug: "other-games",
    name: "Other Games",
    tagline: "Custom Titles · Open Arena",
    description:
      "Reusable tournament engine supporting custom community games added by organizers & admins.",
    modes: "Custom Formats",
    bannerUrl: "/images/games/other-games.jpg",
    accentColor: "#8B5CF6",
    route: "/tournaments",
    isTrending: false,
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
    bannerUrl: artworks[cg.slug] || cg.bannerUrl || "/images/games/other-games.jpg",
    route: cg.route || `/tournaments?game=${encodeURIComponent(cg.slug)}`,
  }));
  return [...defaults, ...extras];
}

export function getGameBanner(
  slug: string,
  siteAssets?: SiteAssets,
  customGames: GameConfig[] = []
): string {
  if (siteAssets?.gameArtworks?.[slug]) {
    return siteAssets.gameArtworks[slug];
  }
  const found =
    DEFAULT_GAMES.find((g) => g.slug === slug) ||
    customGames.find((g) => g.slug === slug);
  return found?.bannerUrl || "/images/games/other-games.jpg";
}
