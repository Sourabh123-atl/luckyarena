"use client";

import React from "react";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import {
  Check,
  Copy,
  Crown,
  Download,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatShortDate } from "@/lib/utils";
import type { GiveawayDrawLog } from "@/lib/types";

export function WinnerCertificateCard({
  draw,
  triggerConfetti = false,
}: {
  draw: GiveawayDrawLog;
  triggerConfetti?: boolean;
}) {
  const { toast } = useToast();
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!triggerConfetti) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
      colors: ["#D4AF72", "#F5F0E8", "#A88954"],
    });
  }, [triggerConfetti, draw.id]);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/winners/${draw.id}`
      : `/winners/${draw.id}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({
        title: "Result link copied",
        description: "Shareable winner certificate URL copied to clipboard.",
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

    // Background
    ctx.fillStyle = "#101010";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer Gold Frame
    ctx.strokeStyle = "#D4AF72";
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);
    ctx.strokeStyle = "#303030";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(58, 58, canvas.width - 116, canvas.height - 116);

    // Header
    ctx.fillStyle = "#D4AF72";
    ctx.font = "600 22px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("LUCKYARENA · VERIFIED WINNER CERTIFICATE", 700, 128);

    // Title
    ctx.fillStyle = "#F5F0E8";
    ctx.font = "700 46px Georgia, serif";
    ctx.fillText(draw.giveawayTitle.slice(0, 48), 700, 200);

    ctx.fillStyle = "#929292";
    ctx.font = "500 24px Arial, sans-serif";
    ctx.fillText(`Prize: ${draw.prizeTitle}`, 700, 250);

    // Divider
    ctx.strokeStyle = "#D4AF72";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(420, 290);
    ctx.lineTo(980, 290);
    ctx.stroke();

    // Winner Name
    ctx.fillStyle = "#929292";
    ctx.font = "600 18px Arial, sans-serif";
    ctx.fillText("OFFICIAL RANDOMLY SELECTED WINNER", 700, 355);

    ctx.fillStyle = "#D4AF72";
    ctx.font = "700 64px Georgia, serif";
    ctx.fillText(primaryWinner.username, 700, 435);

    // Winning Comment
    ctx.fillStyle = "#F5F0E8";
    ctx.font = "italic 24px Georgia, serif";
    const commentPreview =
      primaryWinner.winningComment.length > 78
        ? `"${primaryWinner.winningComment.slice(0, 75)}..."`
        : `"${primaryWinner.winningComment}"`;
    ctx.fillText(commentPreview, 700, 515);

    if (draw.winners.length > 1) {
      ctx.fillStyle = "#929292";
      ctx.font = "500 20px Arial, sans-serif";
      const others = draw.winners
        .slice(1)
        .map((w) => `#${w.rank} ${w.username}`)
        .join("  ·  ");
      ctx.fillText(`Additional Winners: ${others}`, 700, 575);
    }

    // Audit Footer Box
    ctx.fillStyle = "#191919";
    ctx.fillRect(110, 640, 1180, 140);
    ctx.strokeStyle = "#303030";
    ctx.strokeRect(110, 640, 1180, 140);

    ctx.textAlign = "left";
    ctx.fillStyle = "#D4AF72";
    ctx.font = "600 17px Arial, sans-serif";
    ctx.fillText(`CERTIFICATE CODE: ${primaryWinner.certificateCode}`, 145, 685);
    ctx.fillStyle = "#929292";
    ctx.font = "16px monospace";
    ctx.fillText(`SNAPSHOT SHA-256: ${draw.snapshotSha256}`, 145, 720);
    ctx.fillText(
      `POOL: ${draw.eligibleCount} ELIGIBLE · ALGORITHM: ${draw.rngAlgorithm} · DRAWN: ${draw.drawnAt}`,
      145,
      752
    );

    const link = document.createElement("a");
    link.download = `luckyarena-certificate-${primaryWinner.certificateCode}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();

    toast({
      title: "Certificate downloaded",
      description: `Saved PNG certificate (${primaryWinner.certificateCode}).`,
      type: "success",
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.35 }}
    >
      <Card className="overflow-hidden border-[#D4AF72]/50 bg-[#161616]">
        <div className="border-b border-[#303030] bg-[#191919] px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Crown className="h-5 w-5 text-[#D4AF72]" aria-hidden="true" />
              <span className="font-display text-lg font-semibold text-[#F5F0E8]">
                Official Winner Announcement
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{draw.platform.toUpperCase()}</Badge>
              <Badge variant="success">
                <ShieldCheck className="h-3 w-3" />
                {draw.rngAlgorithm}
              </Badge>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="text-center">
            <p className="text-xs font-semibold tracking-[0.2em] text-[#D4AF72] uppercase">
              {draw.giveawayTitle}
            </p>
            <p className="mt-1 text-sm text-[#929292]">Prize: {draw.prizeTitle}</p>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {draw.winners.map((winner) => (
              <div
                key={winner.id}
                className="flex flex-col justify-between rounded-xl border border-[#D4AF72]/40 bg-[#101010] p-5"
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#D4AF72]/60 bg-[#191919] font-display text-lg font-semibold text-[#D4AF72]">
                    {winner.username.replace(/^@/, "").slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge>Winner #{winner.rank}</Badge>
                      <span className="font-mono text-[11px] text-[#929292]">
                        {winner.certificateCode}
                      </span>
                    </div>
                    <p className="font-display mt-1 truncate text-2xl font-semibold text-[#F5F0E8]">
                      {winner.username}
                    </p>
                  </div>
                </div>

                <blockquote className="mt-4 rounded-lg border border-[#303030] bg-[#161616] px-4 py-3 text-sm italic text-[#F5F0E8]/90">
                  &ldquo;{winner.winningComment}&rdquo;
                </blockquote>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-3 rounded-xl border border-[#303030] bg-[#101010] p-4 text-xs sm:grid-cols-4">
            <div>
              <p className="text-[#929292]">Eligible Pool</p>
              <p className="mt-1 font-semibold text-[#F5F0E8]">
                {draw.eligibleCount} participants
              </p>
            </div>
            <div>
              <p className="text-[#929292]">Duplicates Removed</p>
              <p className="mt-1 font-semibold text-[#F5F0E8]">
                {draw.duplicatesRemoved}
              </p>
            </div>
            <div>
              <p className="text-[#929292]">Draw Timestamp</p>
              <p className="mt-1 font-semibold text-[#F5F0E8]">
                {formatShortDate(draw.drawnAt)}
              </p>
            </div>
            <div>
              <p className="text-[#929292]">Snapshot SHA-256</p>
              <p className="mt-1 truncate font-mono text-[11px] text-[#D4AF72]">
                {draw.snapshotSha256}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2.5">
              <Button onClick={handleDownloadCertificate}>
                <Download className="h-4 w-4" aria-hidden="true" />
                Download Winner Certificate
              </Button>
              <Button variant="outline" onClick={handleCopyLink}>
                {copied ? (
                  <Check className="h-4 w-4 text-[#D4AF72]" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                {copied ? "Copied" : "Share Result"}
              </Button>
            </div>
            <Link
              href={`/winners/${draw.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4AF72] hover:underline"
            >
              Open Public Result Page
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
