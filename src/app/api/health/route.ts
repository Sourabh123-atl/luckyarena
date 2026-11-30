import { NextResponse } from "next/server";
import { createDefaultSiteAssets, getMergedGames } from "@/lib/games";
import { getIntegrationStatus } from "@/lib/env";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { readStore } from "@/lib/store";

export async function GET() {
  const integrations = getIntegrationStatus();
  const store = await readStore();
  const siteAssets = store.siteAssets || createDefaultSiteAssets();
  const games = getMergedGames(siteAssets, store.customGames || []);

  let supabaseDbConnected = false;
  let supabaseDbError: string | null = null;
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { error } = await admin.from("luckyarena_state").select("id").limit(1);
    supabaseDbConnected = !error;
    if (error) supabaseDbError = error.message;
  }

  const totalParticipants =
    store.giveawayDraws.reduce((acc, g) => acc + g.eligibleCount, 0) +
    store.tournaments.reduce((acc, t) => acc + t.registeredParticipants.length, 0) +
    store.cocTournaments.reduce((acc, t) => acc + t.registeredSides.length, 0);

  const totalWinners = store.giveawayDraws.reduce(
    (acc, g) => acc + g.winners.length,
    0
  );

  return NextResponse.json({
    ok: true,
    integrations: {
      ...integrations,
      supabaseServiceKeyConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      supabaseDbConnected,
      supabaseDbError,
    },
    siteAssets,
    games,
    stats: {
      totalGiveaways: store.giveawayDraws.length,
      totalTournaments: store.tournaments.length + store.cocTournaments.length,
      totalCocTournaments: store.cocTournaments.length,
      totalClans: store.cocClans.length,
      totalParticipants,
      totalWinners,
      totalUsers: store.users.length,
    },
  });
}
