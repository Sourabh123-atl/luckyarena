import { NextResponse } from "next/server";
import { createDefaultSiteAssets, getMergedGames } from "@/lib/games";
import { appendAuditLog, readStore, writeStore } from "@/lib/store";
import { slugify } from "@/lib/utils";
import type { GameConfig } from "@/lib/types";

export async function GET() {
  const store = await readStore();
  const siteAssets = store.siteAssets || createDefaultSiteAssets();
  const customGames = store.customGames || [];
  const games = getMergedGames(siteAssets, customGames);

  return NextResponse.json({
    siteAssets,
    customGames,
    games,
  });
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const action = String(body?.action || "");
    const store = await readStore();
    const currentAssets = store.siteAssets || createDefaultSiteAssets();

    if (action === "update_hero") {
      if (typeof body?.heroBannerUrl === "string" && body.heroBannerUrl.trim()) {
        currentAssets.heroBannerUrl = body.heroBannerUrl.trim();
      }
      if (typeof body?.heroHeadline === "string" && body.heroHeadline.trim()) {
        currentAssets.heroHeadline = body.heroHeadline.trim();
      }
      if (typeof body?.heroSubtitle === "string" && body.heroSubtitle.trim()) {
        currentAssets.heroSubtitle = body.heroSubtitle.trim();
      }
      currentAssets.updatedAt = new Date().toISOString();
      store.siteAssets = currentAssets;
      await appendAuditLog(store, {
        actor: "admin",
        action: "SITE_HERO_UPDATED",
        entityType: "site_assets",
        entityId: "hero",
        summary: "Updated homepage hero banner artwork or copy.",
      });
    } else if (action === "update_game_artwork") {
      const slug = String(body?.slug || "").trim();
      const bannerUrl = String(body?.bannerUrl || "").trim();
      if (!slug || !bannerUrl) {
        return NextResponse.json(
          { error: "Game slug and banner URL are required." },
          { status: 400 }
        );
      }
      currentAssets.gameArtworks = {
        ...(currentAssets.gameArtworks || {}),
        [slug]: bannerUrl,
      };
      currentAssets.updatedAt = new Date().toISOString();
      store.siteAssets = currentAssets;
      await appendAuditLog(store, {
        actor: "admin",
        action: "GAME_ARTWORK_UPDATED",
        entityType: "site_assets",
        entityId: slug,
        summary: `Updated artwork banner for game ${slug}.`,
      });
    } else if (action === "add_custom_game") {
      const name = String(body?.name || "").trim();
      if (!name) {
        return NextResponse.json(
          { error: "Game name is required." },
          { status: 400 }
        );
      }
      const slug = slugify(String(body?.slug || name));
      const bannerUrl =
        String(body?.bannerUrl || "").trim() || "/images/games/other-games.jpg";
      const customGame: GameConfig = {
        slug,
        name,
        tagline: String(body?.tagline || "Custom Arena · Open Brackets").trim(),
        description: String(
          body?.description ||
            `Community-hosted ${name} tournaments powered by the LuckyArena tournament engine.`
        ).trim(),
        modes: String(body?.modes || "Solo · Squad · Custom").trim(),
        bannerUrl,
        accentColor: String(body?.accentColor || "#6366F1").trim(),
        route: `/tournaments?game=${encodeURIComponent(slug)}`,
        isCustom: true,
        isTrending: false,
      };
      store.customGames = [
        ...(store.customGames || []).filter((g) => g.slug !== slug),
        customGame,
      ];
      currentAssets.gameArtworks = {
        ...(currentAssets.gameArtworks || {}),
        [slug]: bannerUrl,
      };
      store.siteAssets = currentAssets;
      await appendAuditLog(store, {
        actor: "admin",
        action: "CUSTOM_GAME_ADDED",
        entityType: "game_config",
        entityId: slug,
        summary: `Added custom tournament game: ${name} (${slug}).`,
      });
    } else if (action === "reset_defaults") {
      store.siteAssets = createDefaultSiteAssets();
      await appendAuditLog(store, {
        actor: "admin",
        action: "SITE_ASSETS_RESET",
        entityType: "site_assets",
        entityId: "all",
        summary: "Reset hero and game artworks to default LuckyArena assets.",
      });
    } else {
      return NextResponse.json(
        { error: "Unsupported asset action." },
        { status: 400 }
      );
    }

    await writeStore(store);
    return NextResponse.json({
      ok: true,
      siteAssets: store.siteAssets,
      customGames: store.customGames || [],
      games: getMergedGames(store.siteAssets, store.customGames || []),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update assets." },
      { status: 500 }
    );
  }
}
