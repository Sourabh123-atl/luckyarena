"use client";

import React from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Crown,
  Download,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import {
  DiscordIcon,
  FacebookIcon,
  InstagramIcon,
  TikTokIcon,
  YoutubeIcon,
} from "@/components/ui/brand-icons";
import { Badge, Button } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { WinnerCheckActions } from "./WinnerCheckActions";
import { formatShortDate } from "@/lib/utils";
import type { GiveawayDrawLog } from "@/lib/types";

type RevealTheme = "youtube" | "instagram" | "gaming" | "special";

const ACCENT_THEMES: Record<
  RevealTheme,
  {
    label: string;
    border: string;
    badgeBg: string;
    trophyRing: string;
    trophyColor: string;
    glow: string;
    canvasAccent: string;
  }
> = {
  youtube: {
    label: "YouTube Red Accent",
    border: "border-red-500/45",
    badgeBg: "border-red-500/40 bg-red-500/15 text-red-200",
    trophyRing: "border-red-500/50 bg-red-500/15",
    trophyColor: "text-red-400",
    glow: "from-red-500/20 via-[#6366F1]/15 to-transparent",
    canvasAccent: "#EF4444",
  },
  instagram: {
    label: "Instagram Pink-Purple",
    border: "border-pink-500/45",
    badgeBg: "border-pink-500/40 bg-pink-500/15 text-pink-200",
    trophyRing: "border-pink-500/50 bg-gradient-to-br from-pink-500/20 to-[#8B5CF6]/20",
    trophyColor: "text-pink-300",
    glow: "from-pink-500/20 via-[#8B5CF6]/20 to-transparent",
    canvasAccent: "#EC4899",
  },
  gaming: {
    label: "Gaming Violet-Blue",
    border: "border-[#6366F1]/55",
    badgeBg: "border-[#6366F1]/45 bg-[#6366F1]/20 text-[#A78BFA]",
    trophyRing: "border-[#6366F1]/55 bg-gradient-to-br from-[#6366F1]/25 to-[#8B5CF6]/25",
    trophyColor: "text-[#A78BFA]",
    glow: "from-[#6366F1]/25 via-[#8B5CF6]/20 to-transparent",
    canvasAccent: "#6366F1",
  },
  special: {
    label: "Special Gold-Purple",
    border: "border-amber-400/50",
    badgeBg: "border-amber-400/45 bg-amber-400/15 text-amber-200",
    trophyRing: "border-amber-400/55 bg-gradient-to-br from-amber-400/20 to-[#8B5CF6]/25",
    trophyColor: "text-amber-300",
    glow: "from-amber-400/20 via-[#8B5CF6]/20 to-transparent",
    canvasAccent: "#F59E0B",
  },
};

function PlatformIcon({ platform }: { platform: GiveawayDrawLog["platform"] }) {
  if (platform === "youtube") return <YoutubeIcon className="h-4 w-4 text-red-400" />;
  if (platform === "instagram") return <InstagramIcon className="h-4 w-4 text-pink-400" />;
  if (platform === "tiktok") return <TikTokIcon className="h-4 w-4 text-cyan-300" />;
  if (platform === "facebook") return <FacebookIcon className="h-4 w-4 text-blue-400" />;
  if (platform === "discord") return <DiscordIcon className="h-4 w-4 text-indigo-400" />;
  return <Sparkles className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />;
}

export function WinnerCertificateCard({
  draw,
  triggerConfetti = false,
  backHref,
}: {
  draw: GiveawayDrawLog;
  triggerConfetti?: boolean;
  backHref?: string;
}) {
  const { toast } = useToast();
  const [copied, setCopied] = React.useState(false);

  const defaultTheme: RevealTheme =
    draw.platform === "youtube"
      ? "youtube"
      : draw.platform === "instagram"
      ? "instagram"
      : draw.winners.length > 1
      ? "special"
      : "gaming";

  const [theme, setTheme] = React.useState<RevealTheme>(defaultTheme);
  const activeTheme = ACCENT_THEMES[theme];

  React.useEffect(() => {
    if (!triggerConfetti) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    confetti({
      particleCount: 90,
      spread: 75,
      origin: { y: 0.58 },
      colors: ["#6366F1", "#8B5CF6", "#A78BFA", "#F59E0B", "#F5F5FF"],
    });
  }, [triggerConfetti, draw.id]);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/winners/${draw.id}`
      : `/winners/${draw.id}`;

  const fallbackBackHref =
    backHref ||
    (draw.platform === "youtube"
      ? "/giveaways/youtube"
      : draw.platform === "instagram"
      ? "/giveaways/instagram"
      : draw.platform === "tiktok"
      ? "/giveaways/tiktok"
      : draw.platform === "facebook"
      ? "/giveaways/facebook"
      : "/giveaways/manual");

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({
        title: "Result link copied",
        description: "Shareable winner reveal URL copied to clipboard.",
        type: "success",
      });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast({
        title: "Copy unavailable",
        description: shareUrl,
        type: "info",
      });
    }
  };

  const handleDownloadCertificate = () => {
    const primaryWinner = draw.winners[0];
    if (!primaryWinner) return;

    const canvas = document.createElement("canvas");
    canvas.width = 1400;
    canvas.height = 880;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Navy-violet background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 1400, 880);
    bgGrad.addColorStop(0, "#100F26");
    bgGrad.addColorStop(0.5, "#171632");
    bgGrad.addColorStop(1, "#1D1B3B");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle atmospheric radial glow
    const rad = ctx.createRadialGradient(700, 260, 40, 700, 260, 520);
    rad.addColorStop(0, "rgba(139, 92, 246, 0.25)");
    rad.addColorStop(1, "rgba(16, 15, 38, 0)");
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer Border
    ctx.strokeStyle = activeTheme.canvasAccent;
    ctx.lineWidth = 4;
    ctx.strokeRect(40, 40, canvas.width - 80, canvas.height - 80);
    ctx.strokeStyle = "#302D55";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(56, 56, canvas.width - 112, canvas.height - 112);

    // Header
    ctx.fillStyle = "#A78BFA";
    ctx.font = "700 22px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      `LUCKYARENA · WINNER REVEAL (${draw.platform.toUpperCase()})`,
      700,
      126
    );

    // Title
    ctx.fillStyle = "#F5F5FF";
    ctx.font = "700 44px Arial, sans-serif";
    ctx.fillText(draw.giveawayTitle.slice(0, 46), 700, 198);

    ctx.fillStyle = "#A5A4C4";
    ctx.font = "500 24px Arial, sans-serif";
    ctx.fillText(`Prize: ${draw.prizeTitle}`, 700, 246);

    // Divider
    ctx.strokeStyle = activeTheme.canvasAccent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(420, 286);
    ctx.lineTo(980, 286);
    ctx.stroke();

    // Winner Name
    ctx.fillStyle = "#A5A4C4";
    ctx.font = "700 18px Arial, sans-serif";
    ctx.fillText(`VERIFIED WINNER #${primaryWinner.rank}`, 700, 348);

    ctx.fillStyle = "#F5F5FF";
    ctx.font = "700 64px Arial, sans-serif";
    ctx.fillText(primaryWinner.username, 700, 428);

    // Winning Comment
    ctx.fillStyle = "#A78BFA";
    ctx.font = "italic 24px Arial, sans-serif";
    const commentPreview =
      primaryWinner.winningComment.length > 76
        ? `"${primaryWinner.winningComment.slice(0, 73)}..."`
        : `"${primaryWinner.winningComment}"`;
    ctx.fillText(commentPreview, 700, 505);

    if (draw.winners.length > 1) {
      ctx.fillStyle = "#A5A4C4";
      ctx.font = "500 20px Arial, sans-serif";
      const others = draw.winners
        .slice(1)
        .map((w) => `#${w.rank} ${w.username}`)
        .join("  ·  ");
      ctx.fillText(`Additional Winners: ${others}`, 700, 566);
    }

    // Audit Footer Box
    ctx.fillStyle = "#171632";
    ctx.fillRect(104, 636, 1192, 146);
    ctx.strokeStyle = "#302D55";
    ctx.strokeRect(104, 636, 1192, 146);

    ctx.textAlign = "left";
    ctx.fillStyle = "#A78BFA";
    ctx.font = "700 17px Arial, sans-serif";
    ctx.fillText(`CERTIFICATE CODE: ${primaryWinner.certificateCode}`, 140, 682);
    ctx.fillStyle = "#A5A4C4";
    ctx.font = "16px monospace";
    ctx.fillText(`SNAPSHOT SHA-256: ${draw.snapshotSha256}`, 140, 718);
    ctx.fillText(
      `ELIGIBLE POOL: ${draw.eligibleCount} · RNG: ${draw.rngAlgorithm} · DRAWN: ${draw.drawnAt}`,
      140,
      752
    );

    const link = document.createElement("a");
    link.download = `luckyarena-winner-${primaryWinner.certificateCode}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();

    toast({
      title: "Result image downloaded",
      description: `Saved PNG winner card (${primaryWinner.certificateCode}).`,
      type: "success",
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35 }}
      className={`relative overflow-hidden rounded-3xl border bg-[#1D1B3B] shadow-[0_24px_60px_-20px_rgba(99,102,241,0.45)] ${activeTheme.border}`}
    >
      {/* Top Glow + Celebration Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 overflow-hidden"
      >
        <img
          src="/images/winner-celebration.jpg"
          alt=""
          className="h-full w-full object-cover opacity-20"
        />
        <div className={`absolute inset-0 bg-gradient-to-b ${activeTheme.glow}`} />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#1D1B3B]/60 to-[#1D1B3B]" />
      </div>

      {/* Header Bar */}
      <div className="relative border-b border-[#302D55] bg-[#171632]/90 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#302D55] bg-[#1D1B3B]">
              <PlatformIcon platform={draw.platform} />
            </span>
            <div>
              <p className="text-[11px] font-bold tracking-[0.2em] text-[#A78BFA] uppercase">
                Winner Reveal
              </p>
              <p className="text-xs text-[#A5A4C4] capitalize">
                {draw.platform} Giveaway · Unbiased Server Draw
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">
              <ShieldCheck className="h-3 w-3" />
              {draw.rngAlgorithm}
            </Badge>
          </div>
        </div>

        {/* Accent Switcher */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10px] font-semibold tracking-wider text-[#A5A4C4] uppercase">
            Reveal Theme:
          </span>
          {(Object.keys(ACCENT_THEMES) as RevealTheme[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTheme(key)}
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition-colors ${
                theme === key
                  ? "border-[#A78BFA] bg-[#26234A] text-[#F5F5FF]"
                  : "border-[#302D55] bg-[#100F26] text-[#A5A4C4] hover:text-[#F5F5FF]"
              }`}
            >
              {ACCENT_THEMES[key].label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Reveal Body */}
      <div className="relative p-5 sm:p-8">
        {/* Trophy + Heading */}
        <div className="text-center">
          <motion.div
            initial={{ scale: 0.8, rotate: -6 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 16 }}
            className={`mx-auto flex h-18 w-18 items-center justify-center rounded-2xl border shadow-lg ${activeTheme.trophyRing}`}
          >
            <Trophy className={`h-9 w-9 ${activeTheme.trophyColor}`} aria-hidden="true" />
          </motion.div>

          <h2 className="font-display mt-4 text-2xl font-bold tracking-tight text-[#F5F5FF] sm:text-4xl">
            {draw.giveawayTitle}
          </h2>
          <p className="mt-1.5 text-sm font-medium text-[#A78BFA]">
            Prize: {draw.prizeTitle}
          </p>
          {draw.sourceUrl && (
            <a
              href={draw.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#A5A4C4] underline-offset-4 hover:text-[#F5F5FF] hover:underline"
            >
              View Original Video / Post Reference
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>

        {/* Winner Cards */}
        <div
          className={`mt-7 grid gap-4 ${
            draw.winners.length === 1 ? "mx-auto max-w-2xl grid-cols-1" : "md:grid-cols-2"
          }`}
        >
          {draw.winners.map((winner) => (
            <div
              key={winner.id}
              className={`flex flex-col justify-between rounded-2xl border bg-[#171632] p-5 sm:p-6 ${activeTheme.border}`}
            >
              <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                {winner.avatarUrl ? (
                  <img
                    src={winner.avatarUrl}
                    alt={winner.username}
                    className="h-16 w-16 shrink-0 rounded-full border-2 border-[#A78BFA] object-cover"
                  />
                ) : (
                  <div className="font-display flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-[#A78BFA] bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-xl font-bold text-[#F5F5FF]">
                    {winner.username.replace(/^@/, "").slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${activeTheme.badgeBg}`}
                    >
                      <Crown className="h-3 w-3" aria-hidden="true" />
                      Winner #{winner.rank}
                    </span>
                    <span className="font-mono text-[11px] text-[#A5A4C4]">
                      {winner.certificateCode}
                    </span>
                  </div>
                  <p className="font-display mt-1.5 truncate text-2xl font-bold text-[#F5F5FF] sm:text-3xl">
                    {winner.username}
                  </p>
                </div>
              </div>

              <blockquote className="mt-4 rounded-xl border border-[#302D55] bg-[#100F26] px-4 py-3 text-sm italic leading-relaxed text-[#F5F5FF]/90">
                &ldquo;{winner.winningComment}&rdquo;
              </blockquote>
              <WinnerCheckActions
                winner={winner}
                platform={draw.platform}
                sourceUrl={draw.sourceUrl}
                hostChannelId={draw.hostChannelId}
              />
            </div>
          ))}
        </div>

        {/* Metadata Strip */}
        <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-[#302D55] bg-[#171632] p-4 text-xs sm:grid-cols-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[#A5A4C4]">
              <Users className="h-3.5 w-3.5 text-[#6366F1]" aria-hidden="true" />
              Eligible Pool
            </p>
            <p className="tabular-nums mt-1 font-semibold text-[#F5F5FF]">
              {draw.eligibleCount.toLocaleString()} entries
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[#A5A4C4]">Duplicates Removed</p>
            <p className="tabular-nums mt-1 font-semibold text-[#F5F5FF]">
              {draw.duplicatesRemoved.toLocaleString()}
            </p>
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[#A5A4C4]">
              <Calendar className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
              Draw Date
            </p>
            <p className="tabular-nums mt-1 font-semibold text-[#F5F5FF]">
              {formatShortDate(draw.drawnAt)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[#A5A4C4]">Snapshot SHA-256</p>
            <p className="mt-1 truncate font-mono text-[11px] text-[#A78BFA]">
              {draw.snapshotSha256}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
            <Button onClick={handleDownloadCertificate} className="w-full sm:w-auto">
              <Download className="h-4 w-4" aria-hidden="true" />
              Download Result Image
            </Button>
            <Button
              variant="outline"
              onClick={handleCopyLink}
              className="w-full sm:w-auto"
            >
              {copied ? (
                <Check className="h-4 w-4 text-[#A78BFA]" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              {copied ? "Link Copied" : "Share Result"}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              href={fallbackBackHref}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A5A4C4] hover:text-[#F5F5FF]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Giveaway
            </Link>
            <Link
              href={`/winners/${draw.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A78BFA] hover:underline"
            >
              Open Reveal Page
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
