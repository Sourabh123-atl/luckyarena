"use client";

import React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Gamepad2,
  ImageIcon,
  PlusCircle,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Trophy,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/auth/auth-context";
import { triggerCsvDownload } from "@/lib/csv";
import {
  Badge,
  Button,
  Card,
  ConfigNoticeBanner,
  Input,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatShortDate } from "@/lib/utils";
import type {
  AuditLogEntry,
  CocClan,
  CocDispute,
  CocPlayer,
  GameConfig,
  GiveawayDrawLog,
  SiteAssets,
  UserProfile,
  UserRole,
} from "@/lib/types";

interface ApiConnectionsStatus {
  youtubeConfigured: boolean;
  metaInstagramConfigured: boolean;
  instagramLoginConfigured: boolean;
  facebookPageTokenConfigured: boolean;
  discordBotConfigured?: boolean;
  discordOAuthConfigured?: boolean;
  discordWebhookConfigured?: boolean;
  emailOtpConfigured: boolean;
  supabaseConfigured: boolean;
  clashOfClansConfigured: boolean;
  appUrl: string;
  instagramCallbackUrl: string;
  googleCallbackUrl: string;
  discordCallbackUrl?: string;
}

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(true);
  const [users, setUsers] = React.useState<UserProfile[]>([]);
  const [clans, setClans] = React.useState<CocClan[]>([]);
  const [players, setPlayers] = React.useState<CocPlayer[]>([]);
  const [disputes, setDisputes] = React.useState<CocDispute[]>([]);
  const [giveawayDraws, setGiveawayDraws] = React.useState<GiveawayDrawLog[]>([]);
  const [apiConnections, setApiConnections] =
    React.useState<ApiConnectionsStatus | null>(null);
  const [giveawayTab, setGiveawayTab] = React.useState<
    "all" | "instagram" | "youtube" | "discord"
  >("all");
  const [auditLogs, setAuditLogs] = React.useState<AuditLogEntry[]>([]);

  // Site Assets & Custom Games state
  const [siteAssets, setSiteAssets] = React.useState<SiteAssets | null>(null);
  const [games, setGames] = React.useState<GameConfig[]>([]);
  const [heroUrl, setHeroUrl] = React.useState("");
  const [heroHeadline, setHeroHeadline] = React.useState("");
  const [heroSubtitle, setHeroSubtitle] = React.useState("");
  const [gameUrlInputs, setGameUrlInputs] = React.useState<Record<string, string>>({});

  // Custom Game form
  const [customGameName, setCustomGameName] = React.useState("");
  const [customGameTagline, setCustomGameTagline] = React.useState("");
  const [customGameModes, setCustomGameModes] = React.useState("Solo · Squad · Custom");
  const [customGameBanner, setCustomGameBanner] = React.useState("/images/games/other-games.jpg");
  const [customGameDesc, setCustomGameDesc] = React.useState("");

  const loadAdmin = React.useCallback(() => {
    Promise.all([
      fetch("/api/admin").then((r) => r.json()),
      fetch("/api/assets").then((r) => r.json()),
    ])
      .then(([d, a]) => {
        setUsers(d.users || []);
        setClans(d.clans || []);
        setPlayers(d.players || []);
        setDisputes(d.disputes || []);
        setGiveawayDraws(d.giveawayDraws || []);
        setApiConnections(d.apiConnections || null);
        setAuditLogs(d.auditLogs || []);

        if (a?.siteAssets) {
          setSiteAssets(a.siteAssets);
          setHeroUrl(a.siteAssets.heroBannerUrl || "");
          setHeroHeadline(a.siteAssets.heroHeadline || "");
          setHeroSubtitle(a.siteAssets.heroSubtitle || "");
        }
        if (Array.isArray(a?.games)) {
          setGames(a.games);
          const map: Record<string, string> = {};
          for (const g of a.games as GameConfig[]) {
            map[g.slug] = g.bannerUrl;
          }
          setGameUrlInputs(map);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const adminPatch = async (
    payload: Record<string, unknown>,
    message: string
  ) => {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      toast({ title: message, type: "success" });
      loadAdmin();
    } else {
      toast({ title: "Admin update failed", type: "error" });
    }
  };

  const assetPatch = async (
    payload: Record<string, unknown>,
    message: string
  ) => {
    const res = await fetch("/api/assets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok) {
      toast({ title: message, type: "success" });
      loadAdmin();
    } else {
      toast({
        title: "Asset update failed",
        description: data.error,
        type: "error",
      });
    }
  };

  const handleImageFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoaded: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_800_000) {
      toast({
        title: "Image too large",
        description: "Please choose an image under 1.8 MB or paste an image URL.",
        type: "error",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onLoaded(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  if (!user || (user.role !== "admin" && user.role !== "organizer")) {
    return (
      <AppShell
        title="Admin & Assets Console"
        subtitle="Role-protected governance, artwork management, and dispute adjudication"
      >
        <Card className="p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#A78BFA]" />
          <h2 className="font-display mt-4 text-2xl font-bold text-[#F5F5FF]">
            Admin or Organizer Access Required
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#A5A4C4]">
            Sign in with an administrator or organizer account (`admin@luckyarena.gg` or `organizer@luckyarena.gg`) to manage verifications, disputes, custom games, and site artwork.
          </p>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Admin & Assets Console"
      subtitle="Manage Hero & Game Artwork, add custom games, approve Clash of Clans rosters, and adjudicate disputes"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#6366F1]/40 bg-[#1D1B3B] px-4 py-3">
        <div className="text-xs text-[#A5A4C4]">
          <strong className="text-[#F5F5FF]">Anti-Fake &amp; Giveaway Security Center:</strong>{" "}
          Inspect multi-account social clusters, bot holds, participant appeals, and winner verification logs.
        </div>
        <Link
          href="/admin/fraud"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#6366F1] px-3 text-xs font-semibold text-[#F5F5FF] hover:bg-[#5558E6]"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Open Anti-Fraud Dashboard
        </Link>
      </div>
      <ConfigNoticeBanner
        tone="compliance"
        title="Audit Trail Active"
        message="Every clan verification, dispute resolution, artwork update, custom game addition, and giveaway draw is recorded in the immutable audit log."
      />

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="space-y-6">
          {/* Giveaway Overview Metrics */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-4">
              <p className="text-[11px] font-semibold tracking-wider text-[#A5A4C4] uppercase">
                Total Giveaways
              </p>
              <p className="font-display mt-1.5 text-2xl font-bold tabular-nums text-[#F5F5FF]">
                {giveawayDraws.length}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] font-semibold tracking-wider text-[#A5A4C4] uppercase">
                Total Participants
              </p>
              <p className="font-display mt-1.5 text-2xl font-bold tabular-nums text-[#A78BFA]">
                {giveawayDraws
                  .reduce((sum, g) => sum + Number(g.eligibleCount || 0), 0)
                  .toLocaleString()}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] font-semibold tracking-wider text-[#A5A4C4] uppercase">
                Instagram Giveaways
              </p>
              <p className="font-display mt-1.5 text-2xl font-bold tabular-nums text-pink-400">
                {giveawayDraws.filter((g) => g.platform === "instagram").length}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] font-semibold tracking-wider text-[#A5A4C4] uppercase">
                YouTube Giveaways
              </p>
              <p className="font-display mt-1.5 text-2xl font-bold tabular-nums text-red-400">
                {giveawayDraws.filter((g) => g.platform === "youtube").length}
              </p>
            </Card>
          </div>

          {/* API Connection Settings & Platform Health */}
          {apiConnections && (
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F5F5FF]">
                    <Settings className="h-5 w-5 text-[#A78BFA]" />
                    API Connection Settings &amp; OAuth Status
                  </h2>
                  <p className="mt-1 text-xs text-[#A5A4C4]">
                    All API secrets stay server-side in environment variables. Callback URLs below are ready for Meta &amp; Google OAuth dashboards.
                  </p>
                </div>
                <Badge variant="neutral">{apiConnections.appUrl}</Badge>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    label: "YouTube Data API v3",
                    ok: apiConnections.youtubeConfigured,
                    hint: "Env: YOUTUBE_API_KEY",
                  },
                  {
                    label: "Instagram & Meta OAuth",
                    ok:
                      apiConnections.metaInstagramConfigured ||
                      apiConnections.instagramLoginConfigured,
                    hint: "Env: META_APP_ID + META_APP_SECRET",
                  },
                  {
                    label: "Facebook Page Token",
                    ok: apiConnections.facebookPageTokenConfigured,
                    hint: "Env: META_PAGE_ACCESS_TOKEN",
                  },
                  {
                    label: "Discord Bot API",
                    ok: Boolean(apiConnections.discordBotConfigured),
                    hint: "Env: DISCORD_BOT_TOKEN",
                  },
                  {
                    label: "Discord OAuth2",
                    ok: Boolean(apiConnections.discordOAuthConfigured),
                    hint: "Env: DISCORD_CLIENT_ID + SECRET",
                  },
                  {
                    label: "Discord Webhook",
                    ok: Boolean(apiConnections.discordWebhookConfigured),
                    hint: "Env: DISCORD_WEBHOOK_URL",
                  },
                  {
                    label: "Email OTP (Resend)",
                    ok: apiConnections.emailOtpConfigured,
                    hint: "Env: RESEND_API_KEY",
                  },
                  {
                    label: "Supabase DB & Auth",
                    ok: apiConnections.supabaseConfigured,
                    hint: "Env: NEXT_PUBLIC_SUPABASE_URL",
                  },
                  {
                    label: "Clash of Clans API",
                    ok: apiConnections.clashOfClansConfigured,
                    hint: "Env: COC_API_TOKEN",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#302D55] bg-[#171632] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#F5F5FF]">{item.label}</p>
                      <p className="font-mono text-[10px] text-[#A5A4C4]">{item.hint}</p>
                    </div>
                    <Badge variant={item.ok ? "success" : "warning"}>
                      {item.ok ? "Connected" : "Needs Key"}
                    </Badge>
                  </div>
                ))}
              </div>
              <div className="mt-3 grid gap-2 text-[11px] text-[#A5A4C4] sm:grid-cols-2">
                <div className="rounded-lg border border-[#302D55] bg-[#100F26] px-3 py-2">
                  <span className="font-semibold text-[#F5F5FF]">Meta OAuth Redirect: </span>
                  <code className="break-all text-[#A78BFA]">
                    {apiConnections.instagramCallbackUrl}
                  </code>
                </div>
                <div className="rounded-lg border border-[#302D55] bg-[#100F26] px-3 py-2">
                  <span className="font-semibold text-[#F5F5FF]">Google OAuth Callback: </span>
                  <code className="break-all text-[#A78BFA]">
                    {apiConnections.googleCallbackUrl}
                  </code>
                </div>
                {apiConnections.discordCallbackUrl && (
                  <div className="rounded-lg border border-[#302D55] bg-[#100F26] px-3 py-2 sm:col-span-2">
                    <span className="font-semibold text-[#F5F5FF]">Discord OAuth2 Redirect URI: </span>
                    <code className="break-all text-[#00E5FF]">
                      {apiConnections.discordCallbackUrl}
                    </code>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Giveaway History Management & Winner Reports */}
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F5F5FF]">
                  <Trophy className="h-5 w-5 text-[#A78BFA]" />
                  Giveaway History, Previous Winners &amp; Reports
                </h2>
                <p className="mt-1 text-xs text-[#A5A4C4]">
                  Inspect Instagram and YouTube giveaways, download winner reports, or remove unwanted records.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    triggerCsvDownload(
                      `luckyarena-winner-report-${Date.now()}.csv`,
                      [
                        "DrawID",
                        "Platform",
                        "GiveawayTitle",
                        "Prize",
                        "EligibleParticipants",
                        "Winners",
                        "CertificateCodes",
                        "DataSource",
                        "DrawnAt",
                      ],
                      giveawayDraws.map((g) => [
                        g.id,
                        g.platform,
                        g.giveawayTitle,
                        g.prizeTitle,
                        g.eligibleCount,
                        g.winners.map((w) => w.username).join(" | "),
                        g.winners.map((w) => w.certificateCode).join(" | "),
                        g.dataSource,
                        g.drawnAt,
                      ])
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  Winner Report CSV
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const blob = new Blob(
                      [JSON.stringify(giveawayDraws, null, 2)],
                      { type: "application/json" }
                    );
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `luckyarena-winner-report-${Date.now()}.json`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  JSON
                </Button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {(["all", "instagram", "youtube", "discord"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setGiveawayTab(tab)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                    giveawayTab === tab
                      ? "border-[#6366F1] bg-[#6366F1] text-[#F5F5FF]"
                      : "border-[#302D55] bg-[#171632] text-[#A5A4C4] hover:border-[#6366F1]"
                  }`}
                >
                  {tab === "all" ? `All (${giveawayDraws.length})` : `${tab} (${giveawayDraws.filter((g) => g.platform === tab).length})`}
                </button>
              ))}
            </div>

            <div className="mt-4 max-h-96 space-y-2.5 overflow-y-auto pr-1">
              {giveawayDraws
                .filter((g) => giveawayTab === "all" || g.platform === giveawayTab)
                .map((g) => (
                  <div
                    key={g.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#302D55] bg-[#171632] px-4 py-3 text-xs"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="primary">{g.platform.toUpperCase()}</Badge>
                        <span className="font-semibold text-[#F5F5FF]">
                          {g.giveawayTitle}
                        </span>
                        <span className="text-[#A5A4C4]">
                          · {formatShortDate(g.drawnAt)}
                        </span>
                      </div>
                      <p className="text-[#A5A4C4]">
                        Winners:{" "}
                        <span className="font-semibold text-[#A78BFA]">
                          {g.winners.map((w) => w.username).join(", ") || "—"}
                        </span>{" "}
                        · Eligible: {g.eligibleCount.toLocaleString()} · Source:{" "}
                        {g.dataSource}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/winners/${g.id}`}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#302D55] bg-[#100F26] px-2.5 text-[11px] font-medium text-[#A78BFA] hover:border-[#6366F1]"
                      >
                        Proof
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          adminPatch(
                            { action: "delete_giveaway", drawId: g.id },
                            `Deleted giveaway "${g.giveawayTitle}"`
                          )
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
            </div>
          </Card>

          {/* Replaceable Artwork & Hero Settings */}
          <Card id="assets" className="border-[#6366F1]/45 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F5F5FF]">
                  <ImageIcon className="h-5 w-5 text-[#A78BFA]" />
                  Hero Banner &amp; Game Artwork Manager
                </h2>
                <p className="mt-1 text-xs text-[#A5A4C4]">
                  Replace homepage hero character artwork or customize per-game banners via image URL or file upload.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  assetPatch(
                    { action: "reset_defaults" },
                    "Reset all artworks to defaults"
                  )
                }
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </Button>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                <div>
                  <label htmlFor="hero-url" className="mb-1 block text-xs text-[#A5A4C4]">
                    Hero Artwork Image URL (or upload below)
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      id="hero-url"
                      value={heroUrl}
                      onChange={(e) => setHeroUrl(e.target.value)}
                      placeholder="/images/hero-arena.jpg"
                    />
                    <label className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#302D55] bg-[#171632] px-3.5 text-xs font-semibold text-[#A78BFA] hover:border-[#6366F1]">
                      <Upload className="h-3.5 w-3.5" />
                      Upload File
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleImageFileUpload(e, (url) => setHeroUrl(url))
                        }
                      />
                    </label>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[
                      { label: "Arena Heroes", url: "/images/hero-arena.jpg" },
                      { label: "Supercell Clash", url: "/images/supercell-clash.jpg" },
                      { label: "Trophy Stadium", url: "/images/arena-trophy.jpg" },
                    ].map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setHeroUrl(preset.url)}
                        className="rounded-lg border border-[#302D55] bg-[#171632] px-2.5 py-1 text-[11px] text-[#A5A4C4] hover:border-[#6366F1] hover:text-[#F5F5FF]"
                      >
                        Preset: {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label htmlFor="hero-head" className="mb-1 block text-xs text-[#A5A4C4]">
                    Hero Headline
                  </label>
                  <Input
                    id="hero-head"
                    value={heroHeadline}
                    onChange={(e) => setHeroHeadline(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="hero-sub" className="mb-1 block text-xs text-[#A5A4C4]">
                    Hero Subtitle
                  </label>
                  <Input
                    id="hero-sub"
                    value={heroSubtitle}
                    onChange={(e) => setHeroSubtitle(e.target.value)}
                  />
                </div>
                <Button
                  size="sm"
                  onClick={() =>
                    assetPatch(
                      {
                        action: "update_hero",
                        heroBannerUrl: heroUrl,
                        heroHeadline,
                        heroSubtitle,
                      },
                      "Homepage hero artwork updated"
                    )
                  }
                >
                  Save Hero Settings
                </Button>
              </div>

              <div className="lg:col-span-5">
                <p className="mb-2 text-xs text-[#A5A4C4]">Live Hero Preview</p>
                <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#302D55] bg-[#100F26]">
                  <img
                    src={heroUrl || siteAssets?.heroBannerUrl || "/images/hero-arena.jpg"}
                    alt="Hero artwork preview"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Per-Game Artwork Grid */}
            <div className="mt-7 border-t border-[#302D55] pt-6">
              <h3 className="font-display text-base font-bold text-[#F5F5FF]">
                Per-Game Banner &amp; Character Artwork
              </h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {games.map((g) => (
                  <div
                    key={g.slug}
                    className="flex flex-col justify-between rounded-2xl border border-[#302D55] bg-[#171632] p-4"
                  >
                    <div>
                      <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#302D55] bg-[#100F26]">
                        <img
                          src={gameUrlInputs[g.slug] || g.bannerUrl}
                          alt={g.name}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <p className="mt-3 text-sm font-bold text-[#F5F5FF]">
                        {g.name}
                      </p>
                      <Input
                        aria-label={`Banner URL for ${g.name}`}
                        value={gameUrlInputs[g.slug] ?? g.bannerUrl}
                        onChange={(e) =>
                          setGameUrlInputs((prev) => ({
                            ...prev,
                            [g.slug]: e.target.value,
                          }))
                        }
                        className="mt-2 h-9 text-xs"
                      />
                    </div>
                    <div className="mt-3 flex gap-2">
                      <label className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#302D55] bg-[#1D1B3B] text-[11px] font-medium text-[#A78BFA] hover:border-[#6366F1]">
                        <Upload className="h-3 w-3" />
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleImageFileUpload(e, (url) =>
                              setGameUrlInputs((prev) => ({ ...prev, [g.slug]: url }))
                            )
                          }
                        />
                      </label>
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() =>
                          assetPatch(
                            {
                              action: "update_game_artwork",
                              slug: g.slug,
                              bannerUrl: gameUrlInputs[g.slug] || g.bannerUrl,
                            },
                            `Updated ${g.name} artwork`
                          )
                        }
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Add Custom Game to Reusable Tournament Engine */}
          <Card className="p-5 sm:p-6">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F5F5FF]">
              <Gamepad2 className="h-5 w-5 text-[#A78BFA]" />
              Add Custom Game to Tournament Engine
            </h2>
            <p className="mt-1 text-xs text-[#A5A4C4]">
              New games automatically appear in Explore More Games, All Games, and the Tournament Creator.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="cg-name" className="mb-1 block text-xs text-[#A5A4C4]">
                  Game Name
                </label>
                <Input
                  id="cg-name"
                  value={customGameName}
                  onChange={(e) => setCustomGameName(e.target.value)}
                  placeholder="e.g. Rocket League"
                />
              </div>
              <div>
                <label htmlFor="cg-tag" className="mb-1 block text-xs text-[#A5A4C4]">
                  Tagline
                </label>
                <Input
                  id="cg-tag"
                  value={customGameTagline}
                  onChange={(e) => setCustomGameTagline(e.target.value)}
                  placeholder="3v3 Soccar · 1v1 Duels"
                />
              </div>
              <div>
                <label htmlFor="cg-modes" className="mb-1 block text-xs text-[#A5A4C4]">
                  Supported Modes
                </label>
                <Input
                  id="cg-modes"
                  value={customGameModes}
                  onChange={(e) => setCustomGameModes(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="cg-banner" className="mb-1 block text-xs text-[#A5A4C4]">
                  Banner Image URL
                </label>
                <Input
                  id="cg-banner"
                  value={customGameBanner}
                  onChange={(e) => setCustomGameBanner(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label htmlFor="cg-desc" className="mb-1 block text-xs text-[#A5A4C4]">
                  Description
                </label>
                <Textarea
                  id="cg-desc"
                  rows={2}
                  value={customGameDesc}
                  onChange={(e) => setCustomGameDesc(e.target.value)}
                  placeholder="Short description for the game card..."
                />
              </div>
              <div className="flex items-end">
                <Button
                  className="w-full"
                  onClick={() => {
                    if (!customGameName.trim()) {
                      toast({ title: "Game name is required", type: "error" });
                      return;
                    }
                    assetPatch(
                      {
                        action: "add_custom_game",
                        name: customGameName,
                        tagline: customGameTagline,
                        modes: customGameModes,
                        bannerUrl: customGameBanner,
                        description: customGameDesc,
                      },
                      `Added ${customGameName} to LuckyArena`
                    );
                    setCustomGameName("");
                    setCustomGameTagline("");
                    setCustomGameDesc("");
                  }}
                >
                  <PlusCircle className="h-4 w-4" />
                  Add Game
                </Button>
              </div>
            </div>
          </Card>

          {/* Clan & Player Approvals */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5 sm:p-6">
              <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F5F5FF]">
                <ShieldCheck className="h-5 w-5 text-[#A78BFA]" />
                CoC Clan Verifications
              </h2>
              <div className="mt-4 space-y-3">
                {clans.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#302D55] bg-[#171632] p-3.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#F5F5FF]">
                        {c.name}{" "}
                        <span className="font-mono text-xs text-[#A5A4C4]">
                          {c.clanTag}
                        </span>
                      </p>
                      <Badge
                        variant={
                          c.verificationStatus === "verified"
                            ? "success"
                            : c.verificationStatus === "rejected"
                            ? "danger"
                            : "warning"
                        }
                        className="mt-1"
                      >
                        {c.verificationStatus}
                      </Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() =>
                          adminPatch(
                            { action: "verify_clan", clanId: c.id, status: "verified" },
                            `${c.name} verified`
                          )
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          adminPatch(
                            { action: "verify_clan", clanId: c.id, status: "rejected" },
                            `${c.name} rejected`
                          )
                        }
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Disputes */}
            <Card className="p-5 sm:p-6">
              <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F5F5FF]">
                <ShieldAlert className="h-5 w-5 text-[#A78BFA]" />
                Match &amp; War Disputes ({disputes.length})
              </h2>
              <div className="mt-4 space-y-3">
                {disputes.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-[#302D55] bg-[#171632] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#A78BFA]">
                        {d.tournamentTitle}
                      </span>
                      <Badge
                        variant={d.status === "resolved" ? "success" : "warning"}
                      >
                        {d.status}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-[#F5F5FF]">{d.reason}</p>
                    <p className="mt-1 text-[11px] text-[#A5A4C4]">
                      Raised by: {d.raisedBy}
                    </p>
                    {d.status === "open" && (
                      <div className="mt-3 flex gap-2">
                        <Button
                          size="sm"
                          onClick={() =>
                            adminPatch(
                              {
                                action: "resolve_dispute",
                                disputeId: d.id,
                                status: "resolved",
                              },
                              "Dispute resolved"
                            )
                          }
                        >
                          Resolve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            adminPatch(
                              {
                                action: "resolve_dispute",
                                disputeId: d.id,
                                status: "dismissed",
                              },
                              "Dispute dismissed"
                            )
                          }
                        >
                          Dismiss
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Player Verification & User Roles */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5 sm:p-6">
              <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F5F5FF]">
                <Users className="h-5 w-5 text-[#A78BFA]" />
                User Permissions &amp; Moderation
              </h2>
              <div className="mt-4 space-y-3">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#302D55] bg-[#171632] p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#F5F5FF]">
                        {u.displayName} (@{u.username})
                      </p>
                      <p className="truncate text-xs text-[#A5A4C4]">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select
                        aria-label={`Role for ${u.username}`}
                        value={u.role}
                        onChange={(e) =>
                          adminPatch(
                            {
                              action: "update_user",
                              userId: u.id,
                              role: e.target.value as UserRole,
                            },
                            `Updated ${u.username} role`
                          )
                        }
                        className="h-9 w-32 text-xs"
                      >
                        <option value="user">user</option>
                        <option value="organizer">organizer</option>
                        <option value="admin">admin</option>
                      </Select>
                      <Button
                        size="sm"
                        variant={u.isSuspended ? "outline" : "danger"}
                        onClick={() =>
                          adminPatch(
                            {
                              action: "update_user",
                              userId: u.id,
                              isSuspended: !u.isSuspended,
                            },
                            u.isSuspended ? "User reinstated" : "User suspended"
                          )
                        }
                      >
                        {u.isSuspended ? "Reinstate" : "Suspend"}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-[#F5F5FF]">
                CoC Player Tag Verification
              </h2>
              <div className="mt-4 space-y-2.5">
                {players.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#302D55] bg-[#171632] px-4 py-2.5"
                  >
                    <div>
                      <span className="text-sm font-medium text-[#F5F5FF]">
                        {p.inGameName}
                      </span>
                      <span className="ml-2 font-mono text-xs text-[#A5A4C4]">
                        {p.playerTag} · TH{p.townHallLevel}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant={p.isVerified ? "outline" : "primary"}
                      onClick={() =>
                        adminPatch(
                          {
                            action: "verify_player",
                            playerId: p.id,
                            isVerified: !p.isVerified,
                          },
                          `Updated ${p.inGameName}`
                        )
                      }
                    >
                      {p.isVerified ? "Verified" : "Verify Tag"}
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Audit Logs (Responsive horizontal scroll + accessible region) */}
          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-[#F5F5FF]">
              System Audit Logs
            </h2>
            <div
              tabIndex={0}
              role="region"
              aria-label="System Audit Logs"
              className="mt-4 max-h-80 overflow-auto rounded-xl border border-[#302D55]"
            >
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="sticky top-0 border-b border-[#302D55] bg-[#171632] text-[#A5A4C4] uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Time
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Actor
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Action
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Summary
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#302D55] bg-[#100F26]">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="tabular-nums px-4 py-2.5 whitespace-nowrap text-[#A5A4C4]">
                        {formatShortDate(log.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#F5F5FF]">
                        {log.actor}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#A78BFA]">
                        {log.action}
                      </td>
                      <td className="px-4 py-2.5 text-[#A5A4C4]">
                        {log.summary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
