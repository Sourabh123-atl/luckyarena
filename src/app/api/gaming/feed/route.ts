import { NextResponse } from "next/server";
import { getIntegrationStatus } from "@/lib/env";
import { fetchWithRetry } from "@/lib/http-retry";
import { readStore } from "@/lib/store";

interface FreeToGameEntry {
  id: number;
  title: string;
  thumbnail: string;
  short_description: string;
  game_url: string;
  genre: string;
  platform: string;
  publisher: string;
}

export async function GET() {
  const integrations = getIntegrationStatus();
  const store = await readStore();

  const totalTournaments =
    store.tournaments.length + store.cocTournaments.length;
  const liveTournaments =
    store.tournaments.filter((t) => t.status === "live").length +
    store.cocTournaments.filter((t) => t.status === "live").length;
  const upcomingTournaments =
    store.tournaments.filter(
      (t) => t.status === "upcoming" || t.status === "registration_open"
    ).length +
    store.cocTournaments.filter(
      (t) => t.status === "upcoming" || t.status === "registration_open"
    ).length;
  const completedTournaments =
    store.tournaments.filter((t) => t.status === "completed").length +
    store.cocTournaments.filter((t) => t.status === "completed").length;

  const activeCampaigns = (store.giveawayCampaigns || []).filter(
    (c) => c.status === "active"
  ).length;

  // Build transparent weekday activity telemetry from real stored timestamps
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const activityBuckets = weekdays.map((day) => ({
    day,
    giveaways: 0,
    participants: 0,
    matches: 0,
  }));

  for (const draw of store.giveawayDraws) {
    const idx = new Date(draw.drawnAt).getDay();
    if (Number.isInteger(idx) && activityBuckets[idx]) {
      activityBuckets[idx].giveaways += 1;
      activityBuckets[idx].participants += draw.eligibleCount;
    }
  }
  for (const t of store.tournaments) {
    const idx = new Date(t.createdAt).getDay();
    if (Number.isInteger(idx) && activityBuckets[idx]) {
      activityBuckets[idx].matches += t.matches.length;
      activityBuckets[idx].participants += t.registeredParticipants.length;
    }
  }
  const orderedActivity = [
    ...activityBuckets.slice(1),
    activityBuckets[0],
  ];

  // Cache optional public FreeToGame trending list in memory for 15 minutes (<1ms repeat hits)
  const gState = globalThis as unknown as {
    __laFreeToGameCache?: { items: FreeToGameEntry[]; expiresAt: number };
  };
  let publicGamesFeed: FreeToGameEntry[] = [];
  let publicFeedAvailable = false;

  if (
    gState.__laFreeToGameCache &&
    gState.__laFreeToGameCache.expiresAt > Date.now()
  ) {
    publicGamesFeed = gState.__laFreeToGameCache.items;
    publicFeedAvailable = publicGamesFeed.length > 0;
  } else {
    try {
      const feedRes = await fetchWithRetry(
        "https://www.freetogame.com/api/games?sort-by=popularity",
        { cache: "no-store" },
        { retries: 0, timeoutMs: 550 }
      );
      if (feedRes.ok) {
        const json = await feedRes.json();
        if (Array.isArray(json)) {
          publicGamesFeed = json.slice(0, 6);
          publicFeedAvailable = true;
          gState.__laFreeToGameCache = {
            items: publicGamesFeed,
            expiresAt: Date.now() + 15 * 60_000,
          };
        }
      }
    } catch {
      publicFeedAvailable = false;
    }
  }

  return NextResponse.json({
    ok: true,
    integrations,
    summary: {
      totalUsers: store.users.length,
      activeUsers: store.users.filter((u) => !u.isSuspended).length,
      totalTournaments,
      liveTournaments,
      upcomingTournaments,
      completedTournaments,
      totalGiveaways: store.giveawayDraws.length,
      activeCampaigns,
      totalTeams: store.teams.length,
      totalClans: store.cocClans.length,
      totalParticipants:
        store.giveawayDraws.reduce((acc, g) => acc + g.eligibleCount, 0) +
        store.tournaments.reduce(
          (acc, t) => acc + t.registeredParticipants.length,
          0
        ) +
        store.cocTournaments.reduce(
          (acc, t) => acc + t.registeredSides.length,
          0
        ),
    },
    activitySeries: orderedActivity,
    recentActivities: store.auditLogs.slice(0, 10),
    publicGamesFeed: {
      available: publicFeedAvailable,
      source: "freetogame.com/api/games",
      items: publicGamesFeed,
    },
  });
}
