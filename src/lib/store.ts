import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createDefaultSiteAssets } from "./games";
import { getSupabaseAdminClient } from "./supabase/admin";
import type {
  GiveawayRuleConfig,
  ParticipantVerification,
  PlatformStore,
  SecurityAuditLog,
  Tournament,
} from "./types";

export const DEFAULT_GIVEAWAY_RULES: GiveawayRuleConfig = {
  verificationLevel: "standard",
  minAccountAgeHours: 0,
  onePerSocialAccount: true,
  onePerUserAccount: true,
  onePerVerifiedParticipant: true,
  allowMultipleEntries: false,
  highValueManualReview: false,
  autoLaunchProfilePopup: true,
};

const V2_GAME_TOURNAMENTS: Tournament[] = [
  {
    id: "tour-bs-01",
    slug: "brawl-stars-violet-showdown-cup",
    title: "Brawl Stars 3v3 Gem Grab & Brawl Ball Cup",
    gameSlug: "brawl-stars",
    gameName: "Brawl Stars",
    description:
      "Fast-paced 3v3 team elimination cup featuring Gem Grab, Brawl Ball, and Bounty map rotations.",
    format: "squad",
    bracketType: "single_elimination",
    visibility: "public",
    maxParticipants: 16,
    registeredParticipants: [
      "Neon Mortis",
      "Spike Syndicate",
      "Colt Cruisers",
      "Starlight Trio",
      "Brawl Bandits",
      "Amber Vanguard",
    ],
    registrationDeadline: "2026-12-09T18:00:00.000Z",
    startsAt: "2026-12-11T16:00:00.000Z",
    prizeInfo: "Sponsored Brawl Pass Plus + Champion Trophy Crest",
    rulesText:
      "Best-of-3 sets (First to 2 map wins). Friendly Battle rooms, Power 11 capped, no duplicate brawlers.",
    isFreeEntry: true,
    organizerName: "Aurelius Vale",
    status: "live",
    isApproved: true,
    matches: [
      {
        id: "m-bs-1",
        tournamentId: "tour-bs-01",
        roundNumber: 1,
        matchNumber: 1,
        bracketSide: "winners",
        participantA: "Neon Mortis",
        participantB: "Spike Syndicate",
        scoreA: 2,
        scoreB: 1,
        winner: "Neon Mortis",
        scheduledAt: "2026-12-11T16:00:00.000Z",
        roomCode: "BS-ROOM-712",
        status: "verified",
      },
      {
        id: "m-bs-2",
        tournamentId: "tour-bs-01",
        roundNumber: 1,
        matchNumber: 2,
        bracketSide: "winners",
        participantA: "Colt Cruisers",
        participantB: "Starlight Trio",
        scoreA: 0,
        scoreB: 0,
        scheduledAt: "2026-12-11T17:00:00.000Z",
        roomCode: "BS-ROOM-713",
        status: "scheduled",
      },
    ],
    standings: [
      { rank: 1, participantName: "Neon Mortis", played: 3, wins: 3, losses: 0, points: 9 },
      { rank: 2, participantName: "Spike Syndicate", played: 3, wins: 2, losses: 1, points: 6 },
      { rank: 3, participantName: "Colt Cruisers", played: 2, wins: 1, losses: 1, points: 3 },
    ],
    createdAt: "2026-11-23T11:00:00.000Z",
  },
  {
    id: "tour-bs-02",
    slug: "brawl-stars-solo-showdown-royale",
    title: "Solo Showdown Star Masters",
    gameSlug: "brawl-stars",
    gameName: "Brawl Stars",
    description:
      "Solo survival lobbies across Skull Creek and Feast or Famine with placement point accumulation.",
    format: "solo",
    bracketType: "league",
    visibility: "public",
    maxParticipants: 20,
    registeredParticipants: ["CrowShadow", "ShellyMain", "LeonDash", "PiperAce"],
    registrationDeadline: "2026-12-13T18:00:00.000Z",
    startsAt: "2026-12-14T15:00:00.000Z",
    prizeInfo: "Sponsored Creator Merchandise + Winner Badge",
    rulesText: "No teaming allowed. Screenshot lobby placement proof required.",
    isFreeEntry: true,
    organizerName: "Aurelius Vale",
    status: "registration_open",
    isApproved: true,
    matches: [],
    standings: [
      { rank: 1, participantName: "CrowShadow", played: 4, wins: 3, losses: 1, points: 28 },
      { rank: 2, participantName: "PiperAce", played: 4, wins: 2, losses: 2, points: 24 },
    ],
    createdAt: "2026-11-24T10:00:00.000Z",
  },
  {
    id: "tour-hd-01",
    slug: "hay-day-autumn-harvest-derby",
    title: "Hay Day Champions Neighborhood Derby",
    gameSlug: "hay-day",
    gameName: "Hay Day",
    description:
      "Friendly neighborhood Derby sprint & seasonal crop harvest challenge with community milestone badges.",
    format: "squad",
    bracketType: "league",
    visibility: "public",
    maxParticipants: 24,
    registeredParticipants: [
      "Clover Valley Farm",
      "Golden Wheat Co-op",
      "Sunbeam Acres",
      "Maple Orchard",
      "Bluebell Barn",
    ],
    registrationDeadline: "2026-12-12T18:00:00.000Z",
    startsAt: "2026-12-13T12:00:00.000Z",
    prizeInfo: "Community Harvest Trophy & Creator Spotlight",
    rulesText:
      "320+ point tasks only for Champions League tier. Upload Derby completion screenshot.",
    isFreeEntry: true,
    organizerName: "Aurelius Vale",
    status: "registration_open",
    isApproved: true,
    matches: [],
    standings: [
      { rank: 1, participantName: "Clover Valley Farm", played: 5, wins: 4, losses: 1, points: 42 },
      { rank: 2, participantName: "Golden Wheat Co-op", played: 5, wins: 4, losses: 1, points: 39 },
      { rank: 3, participantName: "Sunbeam Acres", played: 5, wins: 3, losses: 2, points: 34 },
    ],
    createdAt: "2026-11-22T09:30:00.000Z",
  },
  {
    id: "tour-hd-02",
    slug: "hay-day-winter-valley-event",
    title: "Winter Valley Truck & Boat Order Sprint",
    gameSlug: "hay-day",
    gameName: "Hay Day",
    description:
      "Cozy 48-hour community event tracking boat crates, town visitors, and seasonal farm decorations.",
    format: "solo",
    bracketType: "round_robin",
    visibility: "public",
    maxParticipants: 32,
    registeredParticipants: ["FarmerMaya", "RoosterRex", "HoneyBeeFarm"],
    registrationDeadline: "2026-12-19T18:00:00.000Z",
    startsAt: "2026-12-21T10:00:00.000Z",
    prizeInfo: "Seasonal Community Crest & Featured Farm Banner",
    rulesText: "Open to all Farm Levels 25+. Fair play & screenshot verification.",
    isFreeEntry: true,
    organizerName: "Aurelius Vale",
    status: "upcoming",
    isApproved: true,
    matches: [],
    standings: [],
    createdAt: "2026-11-26T08:00:00.000Z",
  },
  {
    id: "tour-cr-01",
    slug: "clash-royale-royal-arena-1v1",
    title: "Royal Arena 1v1 Crown Championship",
    gameSlug: "clash-royale",
    gameName: "Clash Royale",
    description:
      "Competitive 1v1 Best-of-3 Duel format with tournament standard Level 11 caps and live bracket tracking.",
    format: "1v1",
    bracketType: "single_elimination",
    visibility: "public",
    maxParticipants: 32,
    registeredParticipants: [
      "RoyalPekka",
      "MinerCycleOP",
      "IceWizardPro",
      "HogRider26",
      "LogBaitKing",
      "ElectroGiantX",
    ],
    registrationDeadline: "2026-12-08T18:00:00.000Z",
    startsAt: "2026-12-10T17:30:00.000Z",
    prizeInfo: "Sponsored Pass Royale + Arena Champion Crest",
    rulesText:
      "Level 11 Tournament Standard. Best-of-3 Duels (no repeat win conditions across Duel decks).",
    isFreeEntry: true,
    organizerName: "Aurelius Vale",
    status: "live",
    isApproved: true,
    matches: [
      {
        id: "m-cr-1",
        tournamentId: "tour-cr-01",
        roundNumber: 1,
        matchNumber: 1,
        bracketSide: "winners",
        participantA: "RoyalPekka",
        participantB: "MinerCycleOP",
        scoreA: 2,
        scoreB: 0,
        winner: "RoyalPekka",
        scheduledAt: "2026-12-10T17:30:00.000Z",
        roomCode: "CR-CLAN-902",
        status: "verified",
      },
      {
        id: "m-cr-2",
        tournamentId: "tour-cr-01",
        roundNumber: 1,
        matchNumber: 2,
        bracketSide: "winners",
        participantA: "IceWizardPro",
        participantB: "HogRider26",
        scoreA: 1,
        scoreB: 2,
        winner: "HogRider26",
        scheduledAt: "2026-12-10T18:00:00.000Z",
        roomCode: "CR-CLAN-903",
        status: "verified",
      },
    ],
    standings: [
      { rank: 1, participantName: "RoyalPekka", played: 4, wins: 4, losses: 0, points: 12 },
      { rank: 2, participantName: "HogRider26", played: 4, wins: 3, losses: 1, points: 9 },
      { rank: 3, participantName: "LogBaitKing", played: 3, wins: 2, losses: 1, points: 6 },
    ],
    createdAt: "2026-11-24T13:00:00.000Z",
  },
  {
    id: "tour-cr-02",
    slug: "clash-royale-triple-draft-cup",
    title: "Grand Triple Draft Weekend Open",
    gameSlug: "clash-royale",
    gameName: "Clash Royale",
    description:
      "Open-entry Triple Draft bracket where tactical drafting skill decides the Arena Champion.",
    format: "1v1",
    bracketType: "double_elimination",
    visibility: "public",
    maxParticipants: 16,
    registeredParticipants: ["RoyalPekka", "BanditDash", "LavaLoonPro"],
    registrationDeadline: "2026-12-16T18:00:00.000Z",
    startsAt: "2026-12-18T16:00:00.000Z",
    prizeInfo: "Sponsored Emote Pack & Season Trophy",
    rulesText: "Triple Draft Friendly Battle mode. Bo3 elimination.",
    isFreeEntry: true,
    organizerName: "Aurelius Vale",
    status: "registration_open",
    isApproved: true,
    matches: [],
    standings: [],
    createdAt: "2026-11-27T14:00:00.000Z",
  },
];

function migrateStoreV2(store: PlatformStore): { store: PlatformStore; changed: boolean } {
  let changed = false;
  if (!store.siteAssets) {
    store.siteAssets = createDefaultSiteAssets();
    changed = true;
  }
  if (!store.customGames) {
    store.customGames = [];
    changed = true;
  }
  if (!store.seededV2) {
    const existingIds = new Set(store.tournaments.map((t) => t.id));
    for (const t of V2_GAME_TOURNAMENTS) {
      if (!existingIds.has(t.id)) {
        store.tournaments.push(t);
      }
    }
    store.seededV2 = true;
    changed = true;
  }

  // Ensure Anti-Fraud & Security collections exist cleanly on hydrated stores
  if (!store.defaultGiveawayRules) {
    store.defaultGiveawayRules = { ...DEFAULT_GIVEAWAY_RULES };
    changed = true;
  }
  if (!store.giveawayCampaigns) {
    store.giveawayCampaigns = [
      {
        id: "gw-yt-001",
        title: "Creator Studio Flagship Drop — Official Live Comment Draw",
        platform: "youtube",
        prizeTitle: "Collector Headset + 2x Battle Passes",
        hostUsername: "@AureliusGaming",
        status: "active",
        rules: { ...DEFAULT_GIVEAWAY_RULES },
        createdAt: "2026-11-24T10:00:00.000Z",
      },
      {
        id: "gw-ig-001",
        title: "LuckyArena Seasonal Merch & Esports Crate Giveaway",
        platform: "instagram",
        prizeTitle: "Signed Jersey + Creator Deskmat",
        hostUsername: "@AureliusGaming",
        status: "active",
        rules: {
          ...DEFAULT_GIVEAWAY_RULES,
          verificationLevel: "high_value",
          highValueManualReview: true,
        },
        createdAt: "2026-11-26T10:00:00.000Z",
      },
    ];
    changed = true;
  }
  if (!store.participantVerifications) {
    store.participantVerifications = store.users.map(
      (u): ParticipantVerification => ({
        userId: u.id,
        level: u.role === "admin" ? "high_security" : u.isVerified ? "basic" : "none",
        emailVerified: Boolean(u.isVerified),
        emailVerifiedAt: u.isVerified ? u.createdAt : undefined,
        phoneVerified: u.role === "admin",
        phoneVerifiedAt: u.role === "admin" ? u.createdAt : undefined,
        createdAt: u.createdAt,
        updatedAt: u.createdAt,
      })
    );
    changed = true;
  }
  const arrayKeys = [
    "securitySessions",
    "participantNetworkEvents",
    "giveawayEntries",
    "participantIdentityLinks",
    "fraudDetectionEvents",
    "fraudRiskScores",
    "fraudReviewCases",
    "fraudReviewEvidence",
    "giveawayEligibilitySnapshots",
    "giveawayExclusions",
    "winnerVerifications",
    "securityAuditLogs",
  ] as const;
  for (const key of arrayKeys) {
    if (!Array.isArray(store[key])) {
      (store as unknown as Record<string, unknown[]>)[key] = [];
      changed = true;
    }
  }
  return { store, changed };
}

export function appendSecurityAuditLog(
  store: PlatformStore,
  entry: Omit<SecurityAuditLog, "id" | "createdAt">
): void {
  if (!store.securityAuditLogs) store.securityAuditLogs = [];
  store.securityAuditLogs.unshift({
    id: `saud-${randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
    ...entry,
  });
  if (store.securityAuditLogs.length > 400) {
    store.securityAuditLogs = store.securityAuditLogs.slice(0, 400);
  }
}

const DATA_DIR = process.env.VERCEL
  ? path.join("/tmp", "luckyarena-data")
  : path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "luckyarena-store.json");

export function createInitialStore(): PlatformStore {
  return migrateStoreV2({
    seededV2: true,
    siteAssets: createDefaultSiteAssets(),
    customGames: [],
    users: [
      {
        id: "usr-organizer-1",
        username: "aurelius_arena",
        displayName: "Aurelius Vale",
        email: "organizer@luckyarena.gg",
        bio: "Flagship Clash of Clans & Creator Giveaway Organizer.",
        role: "organizer",
        isVerified: true,
        planTier: "organizer_pro",
        createdAt: "2026-09-12T10:00:00.000Z",
      },
      {
        id: "usr-admin-1",
        username: "crown_steward",
        displayName: "Elena Vance",
        email: "admin@luckyarena.gg",
        bio: "Platform Integrity & Tournament Adjudicator.",
        role: "admin",
        isVerified: true,
        planTier: "esports_studio",
        createdAt: "2026-08-01T09:00:00.000Z",
      },
      {
        id: "usr-player-1",
        username: "valkyrie_th17",
        displayName: "Rohan Sharma",
        email: "player@luckyarena.gg",
        bio: "TH17 War Specialist · Clan Leader of Obsidian Crown.",
        role: "user",
        isVerified: true,
        planTier: "free",
        createdAt: "2026-10-04T14:20:00.000Z",
      },
    ],
    connectedAccounts: [
      {
        id: "conn-1",
        userId: "usr-organizer-1",
        platform: "youtube",
        handle: "@AureliusGaming",
        accountType: "YouTube Creator Channel",
        connectedAt: "2026-10-10T11:30:00.000Z",
        status: "connected",
      },
      {
        id: "conn-2",
        userId: "usr-organizer-1",
        platform: "supercell",
        handle: "#9Q8V2YLP",
        accountType: "Clash of Clans Player Tag",
        connectedAt: "2026-10-12T16:10:00.000Z",
        status: "connected",
      },
    ],
    teams: [
      {
        id: "team-1",
        captainUsername: "valkyrie_th17",
        name: "Sovereign Four",
        tag: "SVR",
        game: "BGMI",
        inviteCode: "LA-SVR-9041",
        members: ["Rohan Sharma (IGL)", "AaravK (Assaulter)", "NikhilX (Support)", "VexOP (Sniper)"],
        createdAt: "2026-11-10T10:00:00.000Z",
      },
      {
        id: "team-2",
        captainUsername: "aurelius_arena",
        name: "Gilded Five",
        tag: "GLD",
        game: "Valorant",
        inviteCode: "LA-GLD-3318",
        members: ["Aurelius (Controller)", "Kaelen (Duelist)", "Mirage (Initiator)", "Nova (Sentinel)", "Zed (Flex)"],
        createdAt: "2026-11-12T12:00:00.000Z",
      },
    ],
    contactMessages: [],
    giveawayDraws: [
      {
        id: "draw-grand-royale-01",
        giveawayId: "gw-yt-001",
        giveawayTitle: "TH17 Gold Pass & Custom Peripherals Drop",
        platform: "youtube",
        sourceUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        prizeTitle: "5x Gold Pass + Custom Mechanical Keyboard",
        hostUsername: "@AureliusGaming",
        totalImported: 1428,
        eligibleCount: 1104,
        duplicatesRemoved: 324,
        keywordFilter: "#LUCKYARENA",
        excludedPreviousWinners: true,
        snapshotSha256:
          "7e8f3b9a41d0c82e9c1b54f7a62091d8e3f45a112c9b004f8d2219e84c71a03b",
        rngAlgorithm: "node:crypto.randomInt",
        winners: [
          {
            id: "win-101",
            rank: 1,
            username: "@KaelenStriker",
            winningComment:
              "Been watching since TH12 days! #LUCKYARENA good luck everyone!",
            certificateCode: "LA-7E8F-91C4A2",
            claimed: true,
          },
          {
            id: "win-102",
            rank: 2,
            username: "@NovaQueenCoC",
            winningComment:
              "Queen charge Lalo breakdown was elite #LUCKYARENA",
            certificateCode: "LA-7E8F-44B8D9",
            claimed: false,
          },
        ],
        drawnAt: "2026-11-24T18:30:00.000Z",
        dataSource: "sample_dataset",
      },
      {
        id: "draw-ig-crown-02",
        giveawayId: "gw-ig-002",
        giveawayTitle: "Creator Studio Headset & Merch Capsule",
        platform: "instagram",
        sourceUrl: "https://instagram.com/p/C9xLuckyArena",
        prizeTitle: "Collector Edition Studio Headset",
        hostUsername: "@aurelius.arena",
        totalImported: 640,
        eligibleCount: 512,
        duplicatesRemoved: 128,
        keywordFilter: "ARENA",
        excludedPreviousWinners: true,
        snapshotSha256:
          "4b19d2e77c041a88b9204f61d0e8f4b2c71a9942d3e0f117a55b8910c3e4a812",
        rngAlgorithm: "node:crypto.randomInt",
        winners: [
          {
            id: "win-201",
            rank: 1,
            username: "@mirage.esports",
            winningComment: "Entering for the ARENA studio drop!",
            certificateCode: "LA-4B19-77E20F",
            claimed: true,
          },
        ],
        drawnAt: "2026-11-20T15:15:00.000Z",
        dataSource: "csv_import",
      },
    ],
    tournaments: [
      {
        id: "tour-bgmi-01",
        slug: "obsidian-bgmi-invitational",
        title: "Obsidian BGMI Squad Invitational",
        gameSlug: "bgmi",
        gameName: "BGMI",
        description:
          "Four-map Erangel & Miramar lobby championship with official placement + finish scoring.",
        format: "squad",
        bracketType: "league",
        visibility: "public",
        maxParticipants: 16,
        registeredParticipants: [
          "Sovereign Four",
          "Valkyrie Protocol",
          "Apex Monarchs",
          "Dusk Syndicate",
          "Crimson Guard",
          "Zenith Esports",
        ],
        registrationDeadline: "2026-12-05T18:00:00.000Z",
        startsAt: "2026-12-07T14:00:00.000Z",
        prizeInfo: "Sponsored Peripheral Bundle + Trophy Crest",
        rulesText:
          "10 pts WWCD, 1 pt per elimination. Emulators prohibited. Screenshot lobby verification required.",
        isFreeEntry: true,
        organizerName: "Aurelius Vale",
        status: "live",
        isApproved: true,
        matches: [
          {
            id: "m-bgmi-1",
            tournamentId: "tour-bgmi-01",
            roundNumber: 1,
            matchNumber: 1,
            bracketSide: "group",
            participantA: "Sovereign Four",
            participantB: "Valkyrie Protocol",
            scoreA: 24,
            scoreB: 19,
            winner: "Sovereign Four",
            scheduledAt: "2026-11-28T15:00:00.000Z",
            roomCode: "Lobby #401 · Erangel",
            status: "verified",
          },
          {
            id: "m-bgmi-2",
            tournamentId: "tour-bgmi-01",
            roundNumber: 2,
            matchNumber: 2,
            bracketSide: "group",
            participantA: "Apex Monarchs",
            participantB: "Dusk Syndicate",
            scoreA: 0,
            scoreB: 0,
            scheduledAt: "2026-12-07T16:00:00.000Z",
            roomCode: "Lobby #402 · Miramar",
            status: "scheduled",
          },
        ],
        standings: [
          {
            rank: 1,
            participantName: "Sovereign Four",
            played: 2,
            wins: 1,
            losses: 1,
            kills: 18,
            placementPoints: 16,
            points: 34,
          },
          {
            rank: 2,
            participantName: "Valkyrie Protocol",
            played: 2,
            wins: 1,
            losses: 1,
            kills: 14,
            placementPoints: 15,
            points: 29,
          },
          {
            rank: 3,
            participantName: "Apex Monarchs",
            played: 2,
            wins: 0,
            losses: 2,
            kills: 11,
            placementPoints: 10,
            points: 21,
          },
        ],
        createdAt: "2026-11-18T12:00:00.000Z",
      },
      {
        id: "tour-val-01",
        slug: "champagne-valorant-5v5-cup",
        title: "Champagne Valorant 5v5 Crown Cup",
        gameSlug: "valorant",
        gameName: "Valorant",
        description:
          "Single-elimination 5v5 tactical bracket featuring Ascent, Haven, and Bind map vetoes.",
        format: "5v5",
        bracketType: "single_elimination",
        visibility: "public",
        maxParticipants: 8,
        registeredParticipants: [
          "Gilded Five",
          "Nocturne Tacticians",
          "Ivory Sentinel",
          "Ironclad",
        ],
        registrationDeadline: "2026-12-10T18:00:00.000Z",
        startsAt: "2026-12-12T15:00:00.000Z",
        prizeInfo: "Sponsored Hardware Gear + Winner Banners",
        rulesText:
          "Standard tournament mode, overtime win-by-two, Mumbai/Singapore servers.",
        isFreeEntry: true,
        organizerName: "Aurelius Vale",
        status: "registration_open",
        isApproved: true,
        matches: [
          {
            id: "m-val-1",
            tournamentId: "tour-val-01",
            roundNumber: 1,
            matchNumber: 1,
            bracketSide: "winners",
            participantA: "Gilded Five",
            participantB: "Nocturne Tacticians",
            scoreA: 13,
            scoreB: 9,
            winner: "Gilded Five",
            scheduledAt: "2026-12-12T15:00:00.000Z",
            status: "verified",
          },
          {
            id: "m-val-2",
            tournamentId: "tour-val-01",
            roundNumber: 1,
            matchNumber: 2,
            bracketSide: "winners",
            participantA: "Ivory Sentinel",
            participantB: "Ironclad",
            scoreA: 0,
            scoreB: 0,
            scheduledAt: "2026-12-12T16:30:00.000Z",
            status: "scheduled",
          },
          {
            id: "m-val-3",
            tournamentId: "tour-val-01",
            roundNumber: 2,
            matchNumber: 3,
            bracketSide: "finals",
            participantA: "Gilded Five",
            participantB: "TBD",
            scoreA: 0,
            scoreB: 0,
            scheduledAt: "2026-12-12T18:00:00.000Z",
            status: "scheduled",
          },
        ],
        standings: [
          {
            rank: 1,
            participantName: "Gilded Five",
            played: 1,
            wins: 1,
            losses: 0,
            points: 3,
          },
          {
            rank: 2,
            participantName: "Ivory Sentinel",
            played: 0,
            wins: 0,
            losses: 0,
            points: 0,
          },
        ],
        createdAt: "2026-11-21T09:00:00.000Z",
      },
      {
        id: "tour-ff-01",
        slug: "free-fire-golden-booyah",
        title: "Free Fire Golden Booyah Clash",
        gameSlug: "free-fire",
        gameName: "Free Fire",
        description: "Fast-paced 48-player Squad rooms with instant kill + Booyah scoring.",
        format: "squad",
        bracketType: "league",
        visibility: "public",
        maxParticipants: 12,
        registeredParticipants: ["Royal Rush", "Shadow Wolves", "Gold Phoenix", "Titan Crew"],
        registrationDeadline: "2026-12-14T16:00:00.000Z",
        startsAt: "2026-12-15T17:00:00.000Z",
        prizeInfo: "Sponsored Creator Merchandise",
        rulesText: "Custom Room Bermuda & Purgatory. Mobile only.",
        isFreeEntry: true,
        organizerName: "Aurelius Vale",
        status: "upcoming",
        isApproved: true,
        matches: [],
        standings: [],
        createdAt: "2026-11-25T10:00:00.000Z",
      },
      {
        id: "tour-mc-01",
        slug: "minecraft-crown-build-pvp",
        title: "Minecraft Obsidian Build & PvP Masters",
        gameSlug: "minecraft",
        gameName: "Minecraft",
        description: "Dual-stage Solo PvP duels and 90-minute luxury citadel Build Battle.",
        format: "solo",
        bracketType: "single_elimination",
        visibility: "public",
        maxParticipants: 16,
        registeredParticipants: ["ArchitectRex", "RedstoneVex", "NetherKnight", "GoldChisel"],
        registrationDeadline: "2026-12-18T18:00:00.000Z",
        startsAt: "2026-12-20T15:00:00.000Z",
        prizeInfo: "Sponsored Realm Passes & Title Crest",
        rulesText: "Vanilla 1.21+ build rules; WorldEdit disabled for survival bracket.",
        isFreeEntry: true,
        organizerName: "Aurelius Vale",
        status: "registration_open",
        isApproved: true,
        matches: [],
        standings: [],
        createdAt: "2026-11-26T11:00:00.000Z",
      },
      ...V2_GAME_TOURNAMENTS,
    ],
    cocClans: [
      {
        id: "clan-1",
        clanTag: "#2PP0J89R",
        name: "Obsidian Crown",
        description:
          "Champion I Clan War League roster specializing in coordinated 5v5 and 15v15 pro wars.",
        clanLevel: 24,
        warLeague: "Champion League I",
        leaderName: "Rohan Sharma",
        memberCount: 38,
        verificationStatus: "verified",
        wins: 14,
        totalStars: 412,
        avgDestruction: 96.4,
        roster: [
          { playerTag: "#9Q8V2YLP", inGameName: "ValkyrieTH17", townHallLevel: 17, role: "leader" },
          { playerTag: "#2L9P8QVR", inGameName: "KaelenRoot", townHallLevel: 17, role: "co_leader" },
          { playerTag: "#8C7V2MNP", inGameName: "AegisWarden", townHallLevel: 17, role: "co_leader" },
          { playerTag: "#5R4T9KJL", inGameName: "SovereignPekka", townHallLevel: 16, role: "elder" },
          { playerTag: "#3W6Y8HBG", inGameName: "GildedHog", townHallLevel: 16, role: "member" },
        ],
        createdAt: "2026-09-01T10:00:00.000Z",
      },
      {
        id: "clan-2",
        clanTag: "#8UV90PQL",
        name: "Imperial Valour",
        description:
          "Precision war clan built around anti-3-star base design and disciplined war hit scripts.",
        clanLevel: 21,
        warLeague: "Champion League II",
        leaderName: "Marcus Thorne",
        memberCount: 42,
        verificationStatus: "verified",
        wins: 12,
        totalStars: 389,
        avgDestruction: 94.8,
        roster: [
          { playerTag: "#4J8K2LPQ", inGameName: "ThorneHydra", townHallLevel: 17, role: "leader" },
          { playerTag: "#7P2M9VXZ", inGameName: "VortexLalo", townHallLevel: 17, role: "co_leader" },
          { playerTag: "#9K3B6NRT", inGameName: "IvoryYeti", townHallLevel: 16, role: "elder" },
          { playerTag: "#1M5V8QWE", inGameName: "CitadelBowler", townHallLevel: 16, role: "member" },
          { playerTag: "#6H4N2ASD", inGameName: "LunarMiner", townHallLevel: 15, role: "member" },
        ],
        createdAt: "2026-09-10T10:00:00.000Z",
      },
      {
        id: "clan-3",
        clanTag: "#9GY44RTZ",
        name: "Sovereign Elixir",
        description:
          "South Asia premier friendly-war collective competing in TH15–17 5v5 and 10v10 brackets.",
        clanLevel: 19,
        warLeague: "Master League I",
        leaderName: "Arjun Mehta",
        memberCount: 34,
        verificationStatus: "verified",
        wins: 10,
        totalStars: 341,
        avgDestruction: 92.1,
        roster: [
          { playerTag: "#2A7C9FGH", inGameName: "MehtaQueen", townHallLevel: 17, role: "leader" },
          { playerTag: "#8Z4X1CVB", inGameName: "BlazeElectro", townHallLevel: 16, role: "co_leader" },
          { playerTag: "#5Q9W3ERT", inGameName: "RoyalSweep", townHallLevel: 15, role: "member" },
        ],
        createdAt: "2026-10-02T10:00:00.000Z",
      },
      {
        id: "clan-4",
        clanTag: "#Q0L88VBN",
        name: "Aegis Citadel",
        description: "Pending verification applicant for Season IV 5v5 Gold Crest Cup.",
        clanLevel: 16,
        warLeague: "Crystal League I",
        leaderName: "Dev Patel",
        memberCount: 28,
        verificationStatus: "pending",
        wins: 6,
        totalStars: 210,
        avgDestruction: 89.5,
        roster: [
          { playerTag: "#3V8B2NMQ", inGameName: "AegisDev", townHallLevel: 16, role: "leader" },
        ],
        createdAt: "2026-11-22T10:00:00.000Z",
      },
    ],
    cocPlayers: [
      {
        id: "coc-p-1",
        playerTag: "#9Q8V2YLP",
        inGameName: "ValkyrieTH17",
        townHallLevel: 17,
        trophies: 5940,
        warStars: 2480,
        clanTag: "#2PP0J89R",
        clanName: "Obsidian Crown",
        isVerified: true,
        source: "manual_entry",
      },
      {
        id: "coc-p-2",
        playerTag: "#4J8K2LPQ",
        inGameName: "ThorneHydra",
        townHallLevel: 17,
        trophies: 5890,
        warStars: 2310,
        clanTag: "#8UV90PQL",
        clanName: "Imperial Valour",
        isVerified: true,
        source: "manual_entry",
      },
      {
        id: "coc-p-3",
        playerTag: "#2A7C9FGH",
        inGameName: "MehtaQueen",
        townHallLevel: 17,
        trophies: 5760,
        warStars: 1985,
        clanTag: "#9GY44RTZ",
        clanName: "Sovereign Elixir",
        isVerified: true,
        source: "manual_entry",
      },
      {
        id: "coc-p-4",
        playerTag: "#5R4T9KJL",
        inGameName: "SovereignPekka",
        townHallLevel: 16,
        trophies: 5410,
        warStars: 1640,
        clanTag: "#2PP0J89R",
        clanName: "Obsidian Crown",
        isVerified: true,
        source: "manual_entry",
      },
      {
        id: "coc-p-5",
        playerTag: "#6H4N2ASD",
        inGameName: "LunarMiner",
        townHallLevel: 15,
        trophies: 5120,
        warStars: 1320,
        clanTag: "#8UV90PQL",
        clanName: "Imperial Valour",
        isVerified: false,
        source: "manual_entry",
      },
    ],
    cocTournaments: [
      {
        id: "coc-tour-cvc-5v5",
        slug: "golden-crest-5v5-clan-war",
        title: "Golden Crest 5v5 Clan War Championship",
        description:
          "Flagship 5v5 Clan vs Clan friendly war bracket with strict 15-minute prep / 45-minute battle windows and screenshot verification.",
        category: "clan_vs_clan",
        format: "5v5",
        bracketType: "single_elimination",
        warSize: 5,
        minTownHall: 15,
        maxTownHall: 17,
        thDivisionLabel: "TH 15–17",
        maxParticipants: 8,
        isFreeEntry: true,
        sponsorPrizeSummary: "Sponsor-Funded Gold Pass Bundle & Champion Banner",
        challengeProtocol:
          "Arranged 5v5 Friendly War (15m Prep · 45m Battle · 1 Attack per Member)",
        scoringRules: {
          threeStar: 3,
          twoStar: 2,
          oneStar: 1,
          zeroStar: 0,
          tiebreaker: "destruction_percent",
        },
        organizerName: "Aurelius Vale",
        status: "live",
        isApproved: true,
        registeredSides: [
          {
            id: "reg-c1",
            name: "Obsidian Crown",
            tag: "#2PP0J89R",
            seed: 1,
            verified: true,
          },
          {
            id: "reg-c2",
            name: "Imperial Valour",
            tag: "#8UV90PQL",
            seed: 2,
            verified: true,
          },
          {
            id: "reg-c3",
            name: "Sovereign Elixir",
            tag: "#9GY44RTZ",
            seed: 3,
            verified: true,
          },
          {
            id: "reg-c4",
            name: "Aegis Citadel",
            tag: "#Q0L88VBN",
            seed: 4,
            verified: false,
          },
        ],
        fixtures: [
          {
            id: "fix-cvc-1",
            tournamentId: "coc-tour-cvc-5v5",
            roundNumber: 1,
            matchNumber: 1,
            sideAName: "Obsidian Crown",
            sideATag: "#2PP0J89R",
            sideBName: "Imperial Valour",
            sideBTag: "#8UV90PQL",
            prepStartsAt: "2026-11-29T18:00:00.000Z",
            battleStartsAt: "2026-11-29T18:15:00.000Z",
            battleEndsAt: "2026-11-29T19:00:00.000Z",
            challengeProtocol: "5v5 Friendly War · 1 Attack Each",
            inGameWarResult: "Obsidian Crown 14★ (96.4%) vs Imperial Valour 13★ (93.8%)",
            submittedStarsA: 14,
            submittedDestructionA: 96.4,
            submittedStarsB: 13,
            submittedDestructionB: 93.8,
            verifiedStarsA: 14,
            verifiedDestructionA: 96.4,
            verifiedStarsB: 13,
            verifiedDestructionB: 93.8,
            customPointsA: 14,
            customPointsB: 13,
            status: "verified",
            winnerTag: "#2PP0J89R",
            evidenceNotes: "War log screenshot & replay timestamps verified by Aurelius Vale.",
            attacks: [
              {
                id: "atk-1",
                attackerName: "ValkyrieTH17",
                attackerTag: "#9Q8V2YLP",
                defenderName: "ThorneHydra",
                side: "A",
                stars: 3,
                destructionPercent: 100,
                verified: true,
                createdAt: "2026-11-29T18:24:00.000Z",
              },
              {
                id: "atk-2",
                attackerName: "ThorneHydra",
                attackerTag: "#4J8K2LPQ",
                defenderName: "ValkyrieTH17",
                side: "B",
                stars: 2,
                destructionPercent: 91.5,
                verified: true,
                createdAt: "2026-11-29T18:31:00.000Z",
              },
              {
                id: "atk-3",
                attackerName: "KaelenRoot",
                attackerTag: "#2L9P8QVR",
                defenderName: "VortexLalo",
                side: "A",
                stars: 3,
                destructionPercent: 100,
                verified: true,
                createdAt: "2026-11-29T18:38:00.000Z",
              },
            ],
          },
          {
            id: "fix-cvc-2",
            tournamentId: "coc-tour-cvc-5v5",
            roundNumber: 1,
            matchNumber: 2,
            sideAName: "Sovereign Elixir",
            sideATag: "#9GY44RTZ",
            sideBName: "Aegis Citadel",
            sideBTag: "#Q0L88VBN",
            prepStartsAt: "2026-12-03T18:00:00.000Z",
            battleStartsAt: "2026-12-03T18:15:00.000Z",
            battleEndsAt: "2026-12-03T19:00:00.000Z",
            challengeProtocol: "5v5 Friendly War · 1 Attack Each",
            submittedStarsA: 12,
            submittedDestructionA: 91.2,
            submittedStarsB: 12,
            submittedDestructionB: 89.6,
            customPointsA: 0,
            customPointsB: 0,
            status: "submitted",
            evidenceNotes: "Awaiting organizer screenshot confirmation for tie-breaker destruction %.",
            attacks: [],
          },
        ],
        createdAt: "2026-11-15T10:00:00.000Z",
      },
      {
        id: "coc-tour-1v1-th17",
        slug: "th17-sovereign-1v1-duels",
        title: "TH17 Sovereign 1v1 Mirror Challenge",
        description:
          "Individual 1v1 Best-of-3 Friendly Challenge tournament. Competitors complete arranged mirror-base attacks and submit video/screenshot proof.",
        category: "individual_1v1",
        format: "1v1_bo3",
        bracketType: "single_elimination",
        minTownHall: 17,
        maxTownHall: 18,
        thDivisionLabel: "TH 17–18",
        maxParticipants: 16,
        isFreeEntry: true,
        sponsorPrizeSummary: "Sponsor-Funded Collector Crest & Creator Spotlight",
        challengeProtocol:
          "Arranged Friendly Challenge (Mirror TH17 Base · Best of 3 Attacks · Destruction % Tie-breaker)",
        scoringRules: {
          threeStar: 3,
          twoStar: 2,
          oneStar: 1,
          zeroStar: 0,
          tiebreaker: "destruction_percent",
        },
        organizerName: "Aurelius Vale",
        status: "registration_open",
        isApproved: true,
        registeredSides: [
          {
            id: "reg-p1",
            name: "ValkyrieTH17",
            tag: "#9Q8V2YLP",
            thLevel: 17,
            seed: 1,
            verified: true,
          },
          {
            id: "reg-p2",
            name: "ThorneHydra",
            tag: "#4J8K2LPQ",
            thLevel: 17,
            seed: 2,
            verified: true,
          },
          {
            id: "reg-p3",
            name: "MehtaQueen",
            tag: "#2A7C9FGH",
            thLevel: 17,
            seed: 3,
            verified: true,
          },
          {
            id: "reg-p4",
            name: "KaelenRoot",
            tag: "#2L9P8QVR",
            thLevel: 17,
            seed: 4,
            verified: true,
          },
        ],
        fixtures: [
          {
            id: "fix-1v1-1",
            tournamentId: "coc-tour-1v1-th17",
            roundNumber: 1,
            matchNumber: 1,
            sideAName: "ValkyrieTH17",
            sideATag: "#9Q8V2YLP",
            sideBName: "MehtaQueen",
            sideBTag: "#2A7C9FGH",
            prepStartsAt: "2026-12-06T17:00:00.000Z",
            battleStartsAt: "2026-12-06T17:10:00.000Z",
            battleEndsAt: "2026-12-06T17:40:00.000Z",
            challengeProtocol: "Arranged 1v1 Friendly Challenge · Best of 3",
            submittedStarsA: 0,
            submittedDestructionA: 0,
            submittedStarsB: 0,
            submittedDestructionB: 0,
            customPointsA: 0,
            customPointsB: 0,
            status: "scheduled",
            attacks: [],
          },
        ],
        createdAt: "2026-11-20T12:00:00.000Z",
      },
      {
        id: "coc-tour-cvc-15v15",
        slug: "obsidian-15v15-clan-league",
        title: "Obsidian 15v15 Clan War League",
        description:
          "Round-robin 15v15 clan war league across verified Town Hall 14–17 clans.",
        category: "clan_vs_clan",
        format: "15v15",
        bracketType: "league",
        warSize: 15,
        minTownHall: 14,
        maxTownHall: 17,
        thDivisionLabel: "TH 14–17",
        maxParticipants: 12,
        isFreeEntry: true,
        sponsorPrizeSummary: "Sponsor-Funded Clan Merch & Season Trophy",
        challengeProtocol: "15v15 Arranged Clan War · League Points Table",
        scoringRules: {
          threeStar: 3,
          twoStar: 2,
          oneStar: 1,
          zeroStar: 0,
          tiebreaker: "destruction_percent",
        },
        organizerName: "Aurelius Vale",
        status: "registration_open",
        isApproved: true,
        registeredSides: [
          { id: "reg-l1", name: "Obsidian Crown", tag: "#2PP0J89R", seed: 1, verified: true },
          { id: "reg-l2", name: "Imperial Valour", tag: "#8UV90PQL", seed: 2, verified: true },
          { id: "reg-l3", name: "Sovereign Elixir", tag: "#9GY44RTZ", seed: 3, verified: true },
        ],
        fixtures: [],
        createdAt: "2026-11-22T14:00:00.000Z",
      },
    ],
    cocChallenges: [
      {
        id: "chal-1",
        challengerClanName: "Obsidian Crown",
        challengerClanTag: "#2PP0J89R",
        warSize: 5,
        minTownHall: 16,
        maxTownHall: 17,
        proposedTime: "2026-12-04T19:00:00.000Z",
        notes: "No siege restriction · 15m prep / 45m battle · Streamed live.",
        status: "open",
        createdAt: "2026-11-28T11:00:00.000Z",
      },
      {
        id: "chal-2",
        challengerClanName: "Imperial Valour",
        challengerClanTag: "#8UV90PQL",
        warSize: 10,
        minTownHall: 15,
        maxTownHall: 17,
        proposedTime: "2026-12-05T20:00:00.000Z",
        notes: "TH15-17 mixed breakdown (4/4/2). Official screenshot verification.",
        acceptedByClanName: "Sovereign Elixir",
        acceptedByClanTag: "#9GY44RTZ",
        status: "accepted",
        createdAt: "2026-11-27T16:30:00.000Z",
      },
    ],
    cocDisputes: [
      {
        id: "disp-1",
        fixtureId: "fix-cvc-2",
        tournamentTitle: "Golden Crest 5v5 Clan War Championship",
        raisedBy: "Aegis Citadel (#Q0L88VBN)",
        reason:
          "Requesting review of final 12-12 star tie-breaker screenshot timestamp.",
        evidenceUrl: "https://example.com/war-proof-screenshot",
        status: "open",
        createdAt: "2026-11-29T10:15:00.000Z",
      },
    ],
    cocChampions: [
      {
        id: "champ-1",
        tournamentTitle: "Autumn Sovereign 5v5 Invitational",
        seasonLabel: "Season III · 2026",
        category: "Clan vs Clan",
        winnerName: "Obsidian Crown",
        winnerTag: "#2PP0J89R",
        totalStars: 58,
        avgDestruction: 97.4,
        crownedAt: "2026-10-30T20:00:00.000Z",
      },
      {
        id: "champ-2",
        tournamentTitle: "TH17 Masters 1v1 Duel",
        seasonLabel: "Season III · 2026",
        category: "Individual 1v1",
        winnerName: "ValkyrieTH17",
        winnerTag: "#9Q8V2YLP",
        totalStars: 15,
        avgDestruction: 98.2,
        crownedAt: "2026-10-18T19:00:00.000Z",
      },
    ],
    auditLogs: [
      {
        id: "aud-1",
        actor: "aurelius_arena",
        action: "GIVEAWAY_DRAW_EXECUTED",
        entityType: "giveaway",
        entityId: "gw-yt-001",
        summary: "Selected 2 verified winners from 1,104 eligible YouTube entries (SHA-256 verified).",
        createdAt: "2026-11-24T18:30:00.000Z",
      },
      {
        id: "aud-2",
        actor: "crown_steward",
        action: "COC_WAR_RESULT_VERIFIED",
        entityType: "coc_fixture",
        entityId: "fix-cvc-1",
        summary: "Verified Obsidian Crown 14★ (96.4%) vs Imperial Valour 13★ (93.8%).",
        createdAt: "2026-11-29T19:05:00.000Z",
      },
    ],
  }).store;
}

const STORE_CACHE_TTL_MS = 15_000;

interface StoreGlobalState {
  __laStoreCache?: { store: PlatformStore; expiresAt: number };
  __laStoreInflight?: Promise<PlatformStore>;
  __laSupabaseMeta?: { connected: boolean; error: string | null };
}

const storeGlobal = globalThis as unknown as StoreGlobalState;

export function getStoreBackendStatus(): {
  supabaseDbConnected: boolean;
  supabaseDbError: string | null;
} {
  return {
    supabaseDbConnected: Boolean(storeGlobal.__laSupabaseMeta?.connected),
    supabaseDbError: storeGlobal.__laSupabaseMeta?.error ?? null,
  };
}

async function loadStoreFromBackend(): Promise<PlatformStore> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const queryPromise = supabase
        .from("luckyarena_state")
        .select("payload")
        .eq("id", "main")
        .maybeSingle();

      const res = await Promise.race([
        queryPromise,
        new Promise<{ data: null; error: { message: string } }>((resolve) =>
          setTimeout(
            () => resolve({ data: null, error: { message: "Supabase read timeout" } }),
            2500
          )
        ),
      ]);

      if (!res.error) {
        storeGlobal.__laSupabaseMeta = { connected: true, error: null };
        if (res.data?.payload) {
          const { store, changed } = migrateStoreV2(res.data.payload as PlatformStore);
          if (changed) void writeStore(store);
          return store;
        }
        const initial = createInitialStore();
        void writeStore(initial);
        return initial;
      }
      storeGlobal.__laSupabaseMeta = {
        connected: false,
        error: res.error.message || "Supabase query error",
      };
    } catch (err) {
      storeGlobal.__laSupabaseMeta = {
        connected: false,
        error: err instanceof Error ? err.message : "Supabase unreachable",
      };
      // Fall back to local file store if table isn't migrated yet
    }
  }

  try {
    const raw = await fs.readFile(STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as PlatformStore;
    const { store, changed } = migrateStoreV2(parsed);
    if (changed) await writeStore(store);
    return store;
  } catch {
    const initial = createInitialStore();
    await writeStore(initial);
    return initial;
  }
}

export async function readStore(): Promise<PlatformStore> {
  if (process.env.NODE_ENV === "test") {
    return loadStoreFromBackend();
  }

  const cached = storeGlobal.__laStoreCache;
  if (cached && cached.expiresAt > Date.now()) {
    return cached.store;
  }

  if (storeGlobal.__laStoreInflight) {
    return storeGlobal.__laStoreInflight;
  }

  const pending = loadStoreFromBackend()
    .then((store) => {
      storeGlobal.__laStoreCache = {
        store,
        expiresAt: Date.now() + STORE_CACHE_TTL_MS,
      };
      return store;
    })
    .finally(() => {
      storeGlobal.__laStoreInflight = undefined;
    });

  storeGlobal.__laStoreInflight = pending;
  return pending;
}

export async function writeStore(store: PlatformStore): Promise<void> {
  storeGlobal.__laStoreCache = {
    store,
    expiresAt: Date.now() + STORE_CACHE_TTL_MS,
  };

  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf-8");
  } catch {
    // Graceful fallback if filesystem is read-only in certain serverless runtimes
  }

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      await Promise.race([
        supabase.from("luckyarena_state").upsert({
          id: "main",
          payload: store,
          updated_at: new Date().toISOString(),
        }),
        new Promise<void>((resolve) => setTimeout(resolve, 2500)),
      ]);
      storeGlobal.__laSupabaseMeta = { connected: true, error: null };
    } catch {
      // Local store already persisted above
    }
  }
}

export async function appendAuditLog(
  store: PlatformStore,
  entry: Omit<PlatformStore["auditLogs"][number], "id" | "createdAt">
): Promise<void> {
  store.auditLogs.unshift({
    id: `aud-${randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
    ...entry,
  });
  if (store.auditLogs.length > 200) {
    store.auditLogs = store.auditLogs.slice(0, 200);
  }
}
