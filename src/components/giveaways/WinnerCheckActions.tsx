"use client";

import React from "react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserX,
} from "lucide-react";
import { Badge, Button } from "@/components/ui/primitives";
import type { GiveawayPlatform, GiveawayWinnerRecord } from "@/lib/types";
import type { WinnerLiveVerificationResult } from "@/app/api/giveaways/verify-winner/route";

export function WinnerCheckActions({
  winner,
  platform,
  sourceUrl,
  hostChannelId,
  autoCheck = false,
  canPromoteSubstitute = false,
  onPromoteSubstitute,
}: {
  winner: GiveawayWinnerRecord;
  platform: GiveawayPlatform;
  sourceUrl?: string;
  hostChannelId?: string;
  autoCheck?: boolean;
  canPromoteSubstitute?: boolean;
  onPromoteSubstitute?: (winnerId: string) => void;
}) {
  const [checking, setChecking] = React.useState(false);
  const [verification, setVerification] =
    React.useState<WinnerLiveVerificationResult | null>(null);

  const runLiveVerify = React.useCallback(async () => {
    setChecking(true);
    try {
      const res = await fetch("/api/giveaways/verify-winner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform,
          winnerUsername: winner.username,
          winnerChannelId: winner.platformAccountId,
          externalCommentId: winner.externalCommentId,
          hostChannelId,
          sourceUrl,
          directCommentUrl: winner.directCommentUrl,
          profileUrl: winner.profileUrl,
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as WinnerLiveVerificationResult;
        setVerification(d);
      }
    } finally {
      setChecking(false);
    }
  }, [platform, winner, hostChannelId, sourceUrl]);

  React.useEffect(() => {
    if (!autoCheck) return;
    let active = true;
    queueMicrotask(() => {
      if (active) void runLiveVerify();
    });
    return () => {
      active = false;
    };
  }, [autoCheck, runLiveVerify]);

  const directCommentUrl =
    verification?.links.directCommentUrl || winner.directCommentUrl || sourceUrl;
  const profileUrl = verification?.links.profileUrl || winner.profileUrl;
  const studioUrl = verification?.links.studioCommentsUrl;

  return (
    <div className="mt-3 space-y-2.5 rounded-xl border border-[#302D55] bg-[#171632] p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-[#F5F5FF]">
          Instant Winner Check &amp; Direct Jump
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={checking}
          onClick={runLiveVerify}
        >
          {checking ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <RefreshCw className="h-3 w-3" />
          )}
          Verify Sub / Comment Live
        </Button>
      </div>

      {/* Live Check Badges */}
      {verification && (
        <div className="space-y-1.5 rounded-lg border border-[#302D55] bg-[#100F26] p-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                verification.commentCheck.status === "verified_live"
                  ? "success"
                  : verification.commentCheck.status === "deleted_or_missing"
                  ? "danger"
                  : "neutral"
              }
            >
              {verification.commentCheck.status === "verified_live" ? (
                <CheckCircle2 className="mr-1 h-3 w-3" />
              ) : (
                <MessageSquare className="mr-1 h-3 w-3" />
              )}
              {verification.commentCheck.label}
            </Badge>

            <Badge
              variant={
                verification.followSubCheck.status === "subscribed"
                  ? "success"
                  : verification.followSubCheck.status === "not_subscribed"
                  ? "danger"
                  : "warning"
              }
            >
              {verification.followSubCheck.status === "subscribed" ? (
                <UserCheck className="mr-1 h-3 w-3" />
              ) : verification.followSubCheck.status === "not_subscribed" ? (
                <UserX className="mr-1 h-3 w-3" />
              ) : (
                <ShieldAlert className="mr-1 h-3 w-3" />
              )}
              {verification.followSubCheck.label}
            </Badge>
          </div>
          <p className="text-[11px] text-[#A5A4C4]">
            {verification.commentCheck.detail}{" "}
            {verification.followSubCheck.detail}
          </p>
        </div>
      )}

      {/* Direct Jump Links right to Exact Message/Comment & Profile */}
      <div className="flex flex-wrap items-center gap-2">
        {directCommentUrl && (
          <a
            href={directCommentUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-[#6366F1] px-2.5 text-[11px] font-semibold text-[#F5F5FF] hover:bg-[#5558E6]"
          >
            <MessageSquare className="h-3 w-3" />
            Open Exact Comment / Message
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
        {profileUrl && (
          <a
            href={profileUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-[#302D55] bg-[#100F26] px-2.5 text-[11px] font-medium text-[#A78BFA] hover:border-[#6366F1]"
          >
            Open Winner Profile
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
        {studioUrl && (
          <a
            href={studioUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-[#302D55] bg-[#100F26] px-2.5 text-[11px] font-medium text-[#A5A4C4] hover:border-[#6366F1] hover:text-[#F5F5FF]"
          >
            YT Studio Comments
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
        {canPromoteSubstitute && onPromoteSubstitute && (
          <button
            type="button"
            onClick={() => onPromoteSubstitute(winner.id)}
            className="ml-auto inline-flex h-7 items-center rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20"
          >
            Swap with Substitute
          </button>
        )}
      </div>
    </div>
  );
}
