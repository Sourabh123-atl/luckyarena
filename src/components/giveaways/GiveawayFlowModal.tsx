"use client";

import React from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  Check,
  Clock,
  Disc3,
  Download,
  ExternalLink,
  Flag,
  Gift,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trophy,
  Users,
  X,
  Zap,
} from "lucide-react";
import { Badge, Button, Input, Select, Textarea, ToggleSwitch } from "@/components/ui/primitives";
import { PrizeWheel, buildWheelDisplaySlices } from "@/components/tools/PrizeWheel";
import { WinnerCheckActions } from "./WinnerCheckActions";
import { triggerCsvDownload } from "@/lib/csv";
import { useToast } from "@/components/ui/toast";
import type {
  GiveawayComment,
  GiveawayDrawLog,
  GiveawayPlatform,
} from "@/lib/types";

type FlowStage = "setup" | "plotting" | "participants" | "revealing" | "winners";
type AnimationMode =
  | "wheel"
  | "spinning"
  | "countdown"
  | "lootbox"
  | "race"
  | "knockout";

const REVEAL_METHODS: Array<{
  id: AnimationMode;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    id: "wheel",
    label: "Spin Wheel",
    desc: "Neon prize wheel spin",
    icon: <Disc3 className="h-3.5 w-3.5" />,
  },
  {
    id: "spinning",
    label: "Slot Reel",
    desc: "3-row high-speed shuffle",
    icon: <Sliders className="h-3.5 w-3.5" />,
  },
  {
    id: "countdown",
    label: "Countdown",
    desc: "Dramatic timer reveal",
    icon: <Clock className="h-3.5 w-3.5" />,
  },
  {
    id: "lootbox",
    label: "Mystery Crate",
    desc: "Cyber vault unlock",
    icon: <Gift className="h-3.5 w-3.5" />,
  },
  {
    id: "race",
    label: "Nitro Race",
    desc: "5-lane finish sprint",
    icon: <Flag className="h-3.5 w-3.5" />,
  },
  {
    id: "knockout",
    label: "Knockout",
    desc: "Elimination survival",
    icon: <Zap className="h-3.5 w-3.5" />,
  },
];

const ACCENT_PALETTE = [
  "#6366F1",
  "#8B5CF6",
  "#EC4899",
  "#10B981",
  "#38BDF8",
  "#F59E0B",
];

// Deterministic hash & Fisher-Yates shuffle seeded per drawId so contenders never put Winner #1 at index 0
function fnv1aHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffleWithSeed<T>(items: T[], seed: string): T[] {
  const arr = [...items];
  let s = fnv1aHash(seed) || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Deterministic radial plot coordinates so participant IDs plot cleanly without overlap jitter
function computeRadialPlotPosition(index: number, total: number) {
  const safeTotal = Math.max(1, Math.min(total, 24));
  const ring = index >= 12 ? 1 : 0;
  const ringCount = ring === 0 ? Math.min(12, safeTotal) : Math.max(1, safeTotal - 12);
  const idxInRing = ring === 0 ? index : index - 12;
  const angle = (idxInRing / ringCount) * Math.PI * 2 - Math.PI / 2;
  const radiusPct = ring === 0 ? 33 : 44;
  return {
    left: `${50 + Math.cos(angle) * radiusPct}%`,
    top: `${50 + Math.sin(angle) * radiusPct}%`,
  };
}

export interface GiveawayFlowModalProps {
  open: boolean;
  onClose: () => void;
  platform: GiveawayPlatform;
  giveawayTitle: string;
  prizeTitle: string;
  sourceUrl?: string;
  hostUsername?: string;
  hostChannelId?: string;
  hostAvatarUrl?: string;
  thumbnailUrl?: string;
  comments: GiveawayComment[];
  dataSource: "official_api" | "csv_import" | "manual_entry" | "sample_dataset";
  initialWinnerCount?: number;
  initialKeyword?: string;
  initialMinMentions?: number;
  initialMinComments?: number;
  initialExcludedUsers?: string[];
  initialDeduplicate?: boolean;
  initialExcludePrevious?: boolean;
  onDrawCompleted?: (draw: GiveawayDrawLog) => void;
}

export function GiveawayFlowModal({
  open,
  onClose,
  platform,
  giveawayTitle,
  prizeTitle,
  sourceUrl,
  hostUsername = "@LuckyArena",
  hostChannelId,
  hostAvatarUrl,
  thumbnailUrl,
  comments,
  dataSource,
  initialWinnerCount = 1,
  initialKeyword = "",
  initialMinMentions = 0,
  initialMinComments = 1,
  initialExcludedUsers = [],
  initialDeduplicate = true,
  initialExcludePrevious = true,
  onDrawCompleted,
}: GiveawayFlowModalProps) {
  const { toast } = useToast();

  // Stage state
  const [stage, setStage] = React.useState<FlowStage>("setup");

  // AppSorteos-style controls
  const [winnerCount, setWinnerCount] = React.useState(initialWinnerCount);
  const [substitutesCount, setSubstitutesCount] = React.useState(0);
  const [excludeDuplicates, setExcludeDuplicates] =
    React.useState(initialDeduplicate);
  const [excludePastWinners, setExcludePastWinners] = React.useState(
    initialExcludePrevious
  );
  const [enableCustomPrizes, setEnableCustomPrizes] = React.useState(false);
  const [prizesByRank, setPrizesByRank] = React.useState<string[]>([prizeTitle]);

  // Animation controls
  const [animationMode, setAnimationMode] =
    React.useState<AnimationMode>("countdown");
  const [pickOneByOne, setPickOneByOne] = React.useState(false);
  const [durationSec, setDurationSec] = React.useState(5);
  const [accentColor, setAccentColor] = React.useState("#6366F1");
  const [displayLimit, setDisplayLimit] = React.useState<"all" | 12 | 25 | 50>("all");

  // Advanced filters
  const [enableMinMentions, setEnableMinMentions] = React.useState(
    initialMinMentions > 0
  );
  const [minMentions, setMinMentions] = React.useState(
    Math.max(1, initialMinMentions)
  );
  const [enableMinComments, setEnableMinComments] = React.useState(
    initialMinComments > 1
  );
  const [minComments, setMinComments] = React.useState(
    Math.max(2, initialMinComments)
  );
  const [enableHashtag, setEnableHashtag] = React.useState(
    Boolean(initialKeyword)
  );
  const [hashtagFilter, setHashtagFilter] = React.useState(initialKeyword);
  const [enableMentionTarget, setEnableMentionTarget] = React.useState(false);
  const [requiredMention, setRequiredMention] = React.useState("");
  const [enableBonusChances, setEnableBonusChances] = React.useState(false);
  const [bonusListText, setBonusListText] = React.useState("");
  const [enableBlockList, setEnableBlockList] = React.useState(
    initialExcludedUsers.length > 0
  );
  const [blockListText, setBlockListText] = React.useState(
    initialExcludedUsers.join(", ")
  );
  const [rerollExcludedUsers, setRerollExcludedUsers] = React.useState<string[]>([]);

  // Execution & reveal state
  const [submitting, setSubmitting] = React.useState(false);
  const [plotProgress, setPlotProgress] = React.useState(0);
  const [participantSearch, setParticipantSearch] = React.useState("");
  const [plotViewMode, setPlotViewMode] = React.useState<"scatter" | "list">(
    "list"
  );
  const [countdownLeft, setCountdownLeft] = React.useState(5);
  const [spinningCandidate, setSpinningCandidate] = React.useState<string>("");
  const [wheelRotation, setWheelRotation] = React.useState(0);
  const [revealedCount, setRevealedCount] = React.useState(0);
  const [drawResult, setDrawResult] = React.useState<GiveawayDrawLog | null>(null);

  const wasOpenRef = React.useRef(false);
  const onDrawCompletedRef = React.useRef(onDrawCompleted);
  React.useEffect(() => {
    onDrawCompletedRef.current = onDrawCompleted;
  }, [onDrawCompleted]);

  // Sync incoming defaults ONLY on false -> true transition so parent re-renders never wipe mid-draw stage
  React.useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    queueMicrotask(() => {
      setStage("setup");
      setWinnerCount(Math.max(1, initialWinnerCount));
      setExcludeDuplicates(initialDeduplicate);
      setExcludePastWinners(initialExcludePrevious);
      setHashtagFilter(initialKeyword);
      setEnableHashtag(Boolean(initialKeyword));
      setEnableMinMentions(initialMinMentions > 0);
      setMinMentions(Math.max(1, initialMinMentions));
      setEnableMinComments(initialMinComments > 1);
      setMinComments(Math.max(2, initialMinComments));
      setEnableBlockList(initialExcludedUsers.length > 0);
      setBlockListText(initialExcludedUsers.join(", "));
      setRerollExcludedUsers([]);
      setDrawResult(null);
      setRevealedCount(0);
    });
  }, [
    open,
    initialWinnerCount,
    initialDeduplicate,
    initialExcludePrevious,
    initialKeyword,
    initialMinMentions,
    initialMinComments,
    initialExcludedUsers,
  ]);

  const parsedBlockList = React.useMemo(
    () =>
      enableBlockList
        ? blockListText
            .split(/[\r\n,]+/)
            .map((v) => v.trim())
            .filter(Boolean)
        : [],
    [enableBlockList, blockListText]
  );

  const parsedBonusList = React.useMemo(
    () =>
      enableBonusChances
        ? bonusListText
            .split(/[\r\n,]+/)
            .map((v) => v.trim())
            .filter(Boolean)
        : [],
    [enableBonusChances, bonusListText]
  );

  // Live filtered list for plotting & participant display
  const filteredComments = React.useMemo(() => {
    const kw = enableHashtag ? hashtagFilter.trim().toLowerCase() : "";
    const mentionTgt = enableMentionTarget
      ? requiredMention.trim().toLowerCase().replace(/^@/, "")
      : "";
    const blocked = new Set([
      ...parsedBlockList.map((b) => b.toLowerCase().replace(/^@/, "")),
      ...rerollExcludedUsers.map((b) => b.toLowerCase().replace(/^@/, "")),
    ]);

    const preMatched: GiveawayComment[] = [];
    for (const c of comments) {
      const norm = c.username.trim().toLowerCase().replace(/^@/, "");
      if (!norm || blocked.has(norm)) continue;
      if (kw && !c.commentText.toLowerCase().includes(kw)) continue;
      if (mentionTgt && !c.commentText.toLowerCase().includes(`@${mentionTgt}`)) {
        continue;
      }
      if (enableMinMentions) {
        const matches = c.commentText.match(/(?:^|\s)@[a-zA-Z0-9._]{2,}/g);
        if ((matches ? matches.length : 0) < minMentions) continue;
      }
      preMatched.push(c);
    }

    const activeMinComments = enableMinComments ? Math.max(2, minComments) : 1;
    let counted = preMatched;
    if (activeMinComments > 1) {
      const counts = new Map<string, number>();
      for (const c of preMatched) {
        const key =
          c.platformAccountId ||
          c.authorChannelId ||
          c.username.trim().toLowerCase().replace(/^@/, "");
        counts.set(key, (counts.get(key) || 0) + 1);
      }
      counted = preMatched.filter((c) => {
        const key =
          c.platformAccountId ||
          c.authorChannelId ||
          c.username.trim().toLowerCase().replace(/^@/, "");
        return (counts.get(key) || 0) >= activeMinComments;
      });
    }

    const seen = new Set<string>();
    const out: GiveawayComment[] = [];
    for (const c of counted) {
      const norm = c.username.trim().toLowerCase().replace(/^@/, "");
      if (excludeDuplicates) {
        if (seen.has(norm)) continue;
        seen.add(norm);
      }
      out.push(c);
    }
    return out;
  }, [
    comments,
    enableHashtag,
    hashtagFilter,
    enableMentionTarget,
    requiredMention,
    enableMinMentions,
    minMentions,
    enableMinComments,
    minComments,
    parsedBlockList,
    rerollExcludedUsers,
    excludeDuplicates,
  ]);

  const searchedParticipants = React.useMemo(() => {
    const q = participantSearch.trim().toLowerCase();
    if (!q) return filteredComments;
    return filteredComments.filter(
      (c) =>
        c.username.toLowerCase().includes(q) ||
        c.commentText.toLowerCase().includes(q) ||
        (c.authorChannelId || c.platformAccountId || "")
          .toLowerCase()
          .includes(q)
    );
  }, [filteredComments, participantSearch]);

  const handleConfirmToPlot = () => {
    if (filteredComments.length === 0) {
      toast({
        title: "No eligible participants",
        description: "Adjust your filters or load comments first.",
        type: "error",
      });
      return;
    }
    setStage("plotting");
    setPlotProgress(8);
  };

  // Plotting progress ticker
  React.useEffect(() => {
    if (stage !== "plotting") return;
    let current = 8;
    const interval = setInterval(() => {
      current = Math.min(100, current + 14);
      setPlotProgress(current);
      if (current >= 100) {
        clearInterval(interval);
        setTimeout(() => setStage("participants"), 250);
      }
    }, 220);
    return () => clearInterval(interval);
  }, [stage]);

  // Execute cryptographically random protected draw + run reveal animation
  const handleRunReveal = async (extraExcluded: string[] = rerollExcludedUsers) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/giveaways/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          giveawayTitle,
          prizeTitle,
          platform,
          sourceUrl,
          hostChannelId,
          thumbnailUrl,
          hostAvatarUrl,
          hostUsername,
          participants: comments,
          winnerCount,
          substitutesCount,
          deduplicateUsers: excludeDuplicates,
          requiredKeyword: enableHashtag ? hashtagFilter : "",
          requiredMention: enableMentionTarget ? requiredMention : "",
          minMentions: enableMinMentions ? minMentions : 0,
          minComments: enableMinComments ? minComments : 1,
          blockList: [...parsedBlockList, ...extraExcluded],
          bonusUsers: parsedBonusList,
          prizesByRank: enableCustomPrizes ? prizesByRank : [],
          excludePreviousWinners: excludePastWinners,
          requireSubscriberOnly: false,
          dataSource,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Draw failed",
          description: data.error || "Unable to complete draw.",
          type: "error",
        });
        return;
      }

      setDrawResult(data.draw);
      setCountdownLeft(durationSec);
      setRevealedCount(pickOneByOne ? 1 : data.draw.winners.length);
      setStage("revealing");
    } finally {
      setSubmitting(false);
    }
  };

  // Reveal countdown / spinning timer
  React.useEffect(() => {
    if (stage !== "revealing" || !drawResult) return;

    const names = filteredComments.map((c) => c.username);
    const spinTimer = setInterval(() => {
      if (names.length > 0) {
        setSpinningCandidate(
          names[Math.floor(Math.random() * names.length)]
        );
      }
    }, 90);

    const tickTimer = setInterval(() => {
      setCountdownLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => {
      clearInterval(tickTimer);
      clearInterval(spinTimer);
    };
  }, [stage, drawResult, filteredComments]);

  // Finalize winners cleanly when countdown reaches zero
  React.useEffect(() => {
    if (stage !== "revealing" || !drawResult || countdownLeft > 0) return;
    queueMicrotask(() => {
      setStage("winners");
      onDrawCompletedRef.current?.(drawResult);
      if (
        typeof window !== "undefined" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        confetti({
          particleCount: 90,
          spread: 75,
          origin: { y: 0.6 },
          colors: [accentColor, "#A78BFA", "#F5F5FF", "#10B981"],
        });
      }
    });
  }, [stage, drawResult, countdownLeft, accentColor]);

  const wheelSlices = React.useMemo(
    () =>
      buildWheelDisplaySlices(
        filteredComments.map((c) => c.username),
        40,
        drawResult?.winners?.map((w) => w.username) || []
      ),
    [filteredComments, drawResult]
  );

  // Spin the wheel ONLY after PrizeWheel mounts in stage="revealing" so CSS rotation animates smoothly onto the true winner slice
  const lastSpunDrawIdRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (stage !== "revealing" || animationMode !== "wheel" || !drawResult) {
      if (stage !== "revealing") lastSpunDrawIdRef.current = null;
      return;
    }
    if (lastSpunDrawIdRef.current === drawResult.id) return;
    lastSpunDrawIdRef.current = drawResult.id;

    const drawnName = drawResult.winners?.[0]?.username;
    const targetIdx = drawnName
      ? wheelSlices.findIndex(
          (u) => u.toLowerCase() === drawnName.trim().toLowerCase()
        )
      : 0;
    const safeIdx = targetIdx >= 0 ? targetIdx : 0;
    const sliceDeg = 360 / Math.max(1, wheelSlices.length);
    const centerAngle = safeIdx * sliceDeg + sliceDeg / 2;

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setWheelRotation(
          (prev) => prev - (prev % 360) + 360 * 5 + (360 - centerAngle)
        );
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [stage, animationMode, drawResult, wheelSlices]);

  const winnerNamesList = React.useMemo(
    () => (drawResult?.winners || []).map((w) => w.username),
    [drawResult]
  );

  const winnerNameSet = React.useMemo(
    () => new Set(winnerNamesList.map((w) => w.trim().toLowerCase())),
    [winnerNamesList]
  );

  // Truly shuffled contenders so winner(s) appear in random slots (never fixed at index 0!)
  const raceContenders = React.useMemo(() => {
    const seed = drawResult?.id || "preview-shuffle";
    const allNames = filteredComments.map((c) => c.username);
    const shuffledAll = shuffleWithSeed(allNames, seed);

    if (displayLimit === "all" || shuffledAll.length <= displayLimit) {
      return shuffledAll;
    }

    const selected = shuffledAll.slice(0, displayLimit);
    const presentSet = new Set(selected.map((n) => n.trim().toLowerCase()));
    let replaceIdx = selected.length - 1;
    for (const wName of winnerNamesList) {
      const norm = wName.trim().toLowerCase();
      if (presentSet.has(norm)) continue;
      while (
        replaceIdx > 0 &&
        winnerNameSet.has(selected[replaceIdx].trim().toLowerCase())
      ) {
        replaceIdx -= 1;
      }
      if (replaceIdx >= 0) {
        selected[replaceIdx] = wName;
        presentSet.add(norm);
        replaceIdx -= 1;
      }
    }
    return shuffleWithSeed(selected, `${seed}-capped`);
  }, [drawResult, filteredComments, displayLimit, winnerNamesList, winnerNameSet]);

  const progressRatio =
    durationSec > 0
      ? Math.min(1, Math.max(0.08, (durationSec - countdownLeft) / durationSec))
      : 1;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090818]/85 p-3 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="giveaway-flow-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#232D4B] bg-[#0D111C] shadow-2xl"
          >
            {/* Top Host & Post Header */}
            <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[#302D55] bg-[#171632]/95 px-5 py-3.5 backdrop-blur">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#6366F1]/50 bg-[#1D1B3B] font-display text-xs font-bold text-[#A78BFA]">
                  {hostAvatarUrl ? (
                    <img
                      src={hostAvatarUrl}
                      alt={hostUsername}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    hostUsername.replace("@", "").slice(0, 2).toUpperCase()
                  )}
                </div>
                <div>
                  <h2
                    id="giveaway-flow-title"
                    className="font-display text-sm font-bold text-[#F5F5FF] sm:text-base"
                  >
                    Giveaway by {hostUsername}
                  </h2>
                  <p className="line-clamp-1 text-[11px] text-[#A5A4C4]">
                    {giveawayTitle} · {filteredComments.length} eligible /{" "}
                    {comments.length} total
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close giveaway studio"
                className="rounded-lg border border-[#302D55] bg-[#1D1B3B] p-1.5 text-[#A5A4C4] hover:border-[#6366F1] hover:text-[#F5F5FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5">
              {/* STAGE 1: SETUP CONTROLS (Winners, Substitutes, Animation, Advanced Filters) */}
              {stage === "setup" && (
                <div className="space-y-4">
                  {/* Uncropped 16:9 Giveaway Cover Banner */}
                  {thumbnailUrl && (
                    <div className="overflow-hidden rounded-2xl border border-[#232D4B] bg-[#080A12] shadow-lg">
                      <div className="relative aspect-video max-h-56 w-full overflow-hidden bg-[#080A12]">
                        <img
                          src={thumbnailUrl}
                          alt=""
                          aria-hidden="true"
                          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-md"
                        />
                        <img
                          src={thumbnailUrl}
                          alt={giveawayTitle}
                          className="relative z-10 h-full w-full object-contain"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#232D4B] bg-[#0D111C] px-4 py-2 text-xs">
                        <span className="truncate font-medium text-[#A5AEC8]">
                          {giveawayTitle}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#00E5FF]">
                            <Users className="h-3.5 w-3.5" />
                            {comments.length} Total
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#8B5CF6]/20 px-2 py-0.5 font-semibold text-[#F8FAFC]">
                            {filteredComments.length} Eligible
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Winners & Substitutes Steppers */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#302D55] bg-[#1D1B3B] p-4 text-center">
                      <p className="text-xs font-semibold text-[#A5A4C4]">
                        Winners
                      </p>
                      <div className="mt-2.5 flex items-center justify-between rounded-full border border-[#302D55] bg-[#100F26] px-2 py-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setWinnerCount((c) => Math.max(1, c - 1))
                          }
                          aria-label="Decrease winners"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#F5F5FF] hover:opacity-90"
                          style={{ backgroundColor: accentColor }}
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="font-display text-xl font-bold tabular-nums text-[#F5F5FF]">
                          {winnerCount}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setWinnerCount((c) => Math.min(25, c + 1))
                          }
                          aria-label="Increase winners"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#F5F5FF] hover:opacity-90"
                          style={{ backgroundColor: accentColor }}
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#302D55] bg-[#1D1B3B] p-4 text-center">
                      <p className="text-xs font-semibold text-[#A5A4C4]">
                        Substitutes (Backup)
                      </p>
                      <div className="mt-2.5 flex items-center justify-between rounded-full border border-[#302D55] bg-[#100F26] px-2 py-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setSubstitutesCount((c) => Math.max(0, c - 1))
                          }
                          aria-label="Decrease substitutes"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#F5F5FF] hover:opacity-90"
                          style={{ backgroundColor: accentColor }}
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="font-display text-xl font-bold tabular-nums text-[#F5F5FF]">
                          {substitutesCount}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSubstitutesCount((c) => Math.min(10, c + 1))
                          }
                          aria-label="Increase substitutes"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#F5F5FF] hover:opacity-90"
                          style={{ backgroundColor: accentColor }}
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Core Toggles & Custom Prizes */}
                  <div className="space-y-2">
                    <ToggleSwitch
                      id="flow-dedup"
                      checked={excludeDuplicates}
                      onChange={setExcludeDuplicates}
                      label="Exclude Duplicates"
                      description="Allow a single entry per person / social account"
                    />
                    <ToggleSwitch
                      id="flow-prev"
                      checked={excludePastWinners}
                      onChange={setExcludePastWinners}
                      label="Exclude Past Winners"
                      description="Skip previous verified giveaway champions"
                    />
                    <ToggleSwitch
                      id="flow-prizes"
                      checked={enableCustomPrizes}
                      onChange={setEnableCustomPrizes}
                      label="Set Individual Winner Prizes"
                      description="Assign custom prizes per winning rank"
                    />
                    {enableCustomPrizes && (
                      <div className="grid gap-2 rounded-xl border border-[#302D55] bg-[#100F26] p-3 sm:grid-cols-2">
                        {Array.from({ length: winnerCount }).map((_, idx) => (
                          <Input
                            key={idx}
                            value={prizesByRank[idx] ?? prizeTitle}
                            onChange={(e) => {
                              const next = [...prizesByRank];
                              next[idx] = e.target.value;
                              setPrizesByRank(next);
                            }}
                            placeholder={`Winner #${idx + 1} prize`}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Choose Winner Reveal Method (6 Interactive Modes) + Duration + Color */}
                  <div className="space-y-3 rounded-xl border border-[#232D4B] bg-[#111827] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-ui text-xs font-bold tracking-wider text-[#00E5FF] uppercase">
                        Winner Selection &amp; Reveal Method (6 Modes)
                      </p>
                      <span className="text-[11px] text-[#A5AEC8]">
                        Backed by cryptographic RNG
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {REVEAL_METHODS.map((m) => {
                        const active = animationMode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setAnimationMode(m.id)}
                            className={`flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left transition-all ${
                              active
                                ? "border-[#00E5FF] bg-[#080A12] text-[#F8FAFC] shadow-[0_0_20px_-8px_rgba(0,229,255,0.75)]"
                                : "border-[#232D4B] bg-[#0D111C] text-[#A5AEC8] hover:border-[#8B5CF6] hover:text-[#F8FAFC]"
                            }`}
                          >
                            <span className="flex items-center gap-1.5 text-xs font-bold text-[#F8FAFC]">
                              <span style={{ color: active ? "#00E5FF" : accentColor }}>
                                {m.icon}
                              </span>
                              {m.label}
                            </span>
                            <span className="text-[10px] text-[#A5AEC8]">
                              {m.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <ToggleSwitch
                        id="flow-onebyone"
                        checked={pickOneByOne}
                        onChange={setPickOneByOne}
                        label="Pick winners one by one"
                      />
                      <div className="flex items-center justify-between rounded-xl border border-[#302D55] bg-[#100F26] px-3.5 py-2">
                        <span className="text-xs font-medium text-[#F5F5FF]">
                          Duration (sec.)
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setDurationSec((d) => Math.max(3, d - 1))
                            }
                            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#302D55] bg-[#1D1B3B] text-[#F5F5FF]"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-bold tabular-nums text-[#F5F5FF]">
                            {durationSec}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setDurationSec((d) => Math.min(15, d + 1))
                            }
                            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#302D55] bg-[#1D1B3B] text-[#F5F5FF]"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-[#A5A4C4]">
                        Accent Color
                      </span>
                      <div className="flex items-center gap-2">
                        {ACCENT_PALETTE.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setAccentColor(hex)}
                            aria-label={`Select color ${hex}`}
                            className={`h-6 w-6 rounded-full border-2 transition-transform ${
                              accentColor === hex
                                ? "scale-110 border-[#F5F5FF]"
                                : "border-transparent"
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Advanced Filters */}
                  <div className="space-y-2.5 rounded-xl border border-[#302D55] bg-[#1D1B3B] p-4">
                    <p className="text-xs font-semibold text-[#F5F5FF]">
                      Advanced Filters
                    </p>

                    <ToggleSwitch
                      id="adv-min-mentions"
                      checked={enableMinMentions}
                      onChange={setEnableMinMentions}
                      label="Min of Mentions"
                    />
                    {enableMinMentions && (
                      <Select
                        value={minMentions}
                        onChange={(e) => setMinMentions(Number(e.target.value))}
                      >
                        <option value={1}>Min 1 mention (@tag)</option>
                        <option value={2}>Min 2 mentions (@tags)</option>
                        <option value={3}>Min 3 mentions (@tags)</option>
                        <option value={4}>Min 4 mentions (@tags)</option>
                        <option value={5}>Min 5 mentions (@tags)</option>
                      </Select>
                    )}

                    <ToggleSwitch
                      id="adv-min-comments"
                      checked={enableMinComments}
                      onChange={setEnableMinComments}
                      label="Minimum Comments per User"
                    />
                    {enableMinComments && (
                      <Select
                        value={minComments}
                        onChange={(e) => setMinComments(Number(e.target.value))}
                      >
                        <option value={2}>At least 2 comments</option>
                        <option value={3}>At least 3 comments</option>
                        <option value={4}>At least 4 comments</option>
                        <option value={5}>At least 5 comments</option>
                      </Select>
                    )}

                    <ToggleSwitch
                      id="adv-hashtag"
                      checked={enableHashtag}
                      onChange={setEnableHashtag}
                      label="Filter by #Hashtag / Keyword"
                    />
                    {enableHashtag && (
                      <Input
                        value={hashtagFilter}
                        onChange={(e) => setHashtagFilter(e.target.value)}
                        placeholder="#LUCKYARENA"
                      />
                    )}

                    <ToggleSwitch
                      id="adv-mention-tgt"
                      checked={enableMentionTarget}
                      onChange={setEnableMentionTarget}
                      label="Filter by Required @Mention"
                    />
                    {enableMentionTarget && (
                      <Input
                        value={requiredMention}
                        onChange={(e) => setRequiredMention(e.target.value)}
                        placeholder="@LuckyArena"
                      />
                    )}

                    <ToggleSwitch
                      id="adv-bonus"
                      checked={enableBonusChances}
                      onChange={setEnableBonusChances}
                      label="Bonus & Extra Chances"
                    />
                    {enableBonusChances && (
                      <Textarea
                        rows={2}
                        value={bonusListText}
                        onChange={(e) => setBonusListText(e.target.value)}
                        placeholder="@vip_member, @channel_supporter (comma or line separated)"
                      />
                    )}

                    <ToggleSwitch
                      id="adv-block"
                      checked={enableBlockList}
                      onChange={setEnableBlockList}
                      label="Block List (Exclude Usernames)"
                    />
                    {enableBlockList && (
                      <Textarea
                        rows={2}
                        value={blockListText}
                        onChange={(e) => setBlockListText(e.target.value)}
                        placeholder="@spam_account, @bot_user"
                      />
                    )}
                  </div>

                  <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                    <Button
                      size="lg"
                      onClick={handleConfirmToPlot}
                      className="flex-1"
                      style={{ backgroundColor: accentColor }}
                    >
                      <Sparkles className="h-4 w-4" />
                      Confirm &amp; Plot {filteredComments.length} Users
                    </Button>
                  </div>
                </div>
              )}

              {/* STAGE 2: PLOTTING PARTICIPANT AVATARS & USER IDS */}
              {stage === "plotting" && (
                <div className="space-y-5 py-4 text-center">
                  <div className="relative mx-auto h-72 w-full max-w-md overflow-hidden rounded-2xl border border-[#302D55] bg-[#100F26]">
                    {/* Orbiting Participant Avatar + User ID Bubbles */}
                    {filteredComments.slice(0, 20).map((c, idx) => {
                      const pos = computeRadialPlotPosition(
                        idx,
                        Math.min(20, filteredComments.length)
                      );
                      return (
                        <motion.div
                          key={c.id}
                          initial={{ scale: 0, opacity: 0 }}
                          animate={{
                            scale: [0.85, 1.05, 0.95],
                            opacity: 1,
                            y: [0, -5, 0],
                          }}
                          transition={{
                            delay: idx * 0.06,
                            repeat: Infinity,
                            duration: 2.2,
                          }}
                          style={{ left: pos.left, top: pos.top }}
                          className="absolute -translate-x-1/2 -translate-y-1/2"
                        >
                          <div className="flex items-center gap-1.5 rounded-full border border-[#302D55] bg-[#1D1B3B]/95 px-2 py-1 shadow-lg">
                            {c.avatarUrl ? (
                              <img
                                src={c.avatarUrl}
                                alt={c.username}
                                className="h-5 w-5 rounded-full object-cover"
                              />
                            ) : (
                              <span
                                className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-[#F5F5FF]"
                                style={{ backgroundColor: accentColor }}
                              >
                                {c.username.replace("@", "").slice(0, 1).toUpperCase()}
                              </span>
                            )}
                            <span className="max-w-20 truncate text-[10px] font-medium text-[#F5F5FF]">
                              {c.username}
                            </span>
                          </div>
                        </motion.div>
                      );
                    })}

                    {/* Center Cover / Host Circle */}
                    <div className="absolute top-1/2 left-1/2 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 bg-[#171632] shadow-2xl" style={{ borderColor: accentColor }}>
                      {thumbnailUrl ? (
                        <img
                          src={thumbnailUrl}
                          alt={giveawayTitle}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Trophy className="h-8 w-8 text-[#A78BFA]" />
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="font-display text-base font-bold text-[#F5F5FF]">
                      Giveaway by {hostUsername}
                    </p>
                    <p className="mt-1 text-xs text-[#A5A4C4]">
                      Plotting &amp; verifying {filteredComments.length}{" "}
                      participant IDs... Do not reload this page.
                    </p>
                    <div className="mx-auto mt-3 h-2.5 w-full max-w-md overflow-hidden rounded-full bg-[#100F26]">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${plotProgress}%`,
                          backgroundColor: accentColor,
                        }}
                      />
                    </div>
                  </div>

                  {/* Full Scrollable All-Participants Plot Pool */}
                  <div className="rounded-xl border border-[#232D4B] bg-[#080A12] p-3 text-left">
                    <div className="mb-2 flex items-center justify-between text-[11px] text-[#A5AEC8]">
                      <span>All Plotted Participants ({filteredComments.length})</span>
                      <span className="text-[#00E5FF]">Scrollable Pool</span>
                    </div>
                    <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pr-1">
                      {filteredComments.map((c, idx) => (
                        <span
                          key={`plot-pill-${c.id}`}
                          className="inline-flex items-center gap-1 rounded-full border border-[#232D4B] bg-[#111827] px-2.5 py-1 text-[11px] text-[#F8FAFC]"
                        >
                          <span className="font-mono text-[10px] text-[#00E5FF]">#{idx + 1}</span>
                          {c.username}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* STAGE 3: PLOTTED PARTICIPANTS DIRECTORY & VISUAL PLOT */}
              {stage === "participants" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#302D55] bg-[#1D1B3B] px-4 py-3">
                    <div>
                      <p className="text-xs font-bold tracking-wider uppercase text-[#F5F5FF]">
                        Participants Plotted
                      </p>
                      <p className="text-[11px] text-[#A5A4C4]">
                        Total {filteredComments.length} verified entries ready
                        for draw
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPlotViewMode("list")}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                          plotViewMode === "list"
                            ? "text-[#F5F5FF]"
                            : "bg-[#100F26] text-[#A5A4C4]"
                        }`}
                        style={
                          plotViewMode === "list"
                            ? { backgroundColor: accentColor }
                            : undefined
                        }
                      >
                        List ({filteredComments.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlotViewMode("scatter")}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                          plotViewMode === "scatter"
                            ? "text-[#F5F5FF]"
                            : "bg-[#100F26] text-[#A5A4C4]"
                        }`}
                        style={
                          plotViewMode === "scatter"
                            ? { backgroundColor: accentColor }
                            : undefined
                        }
                      >
                        ID Grid Plot
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#A5A4C4]" />
                    <Input
                      value={participantSearch}
                      onChange={(e) => setParticipantSearch(e.target.value)}
                      placeholder="Search participant username, comment, or Channel/Account ID..."
                      className="pl-9"
                    />
                  </div>

                  {plotViewMode === "scatter" ? (
                    <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                      {searchedParticipants.map((c, idx) => (
                        <div
                          key={c.id}
                          className="rounded-xl border border-[#302D55] bg-[#100F26] p-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            {c.avatarUrl ? (
                              <img
                                src={c.avatarUrl}
                                alt={c.username}
                                className="h-6 w-6 rounded-full object-cover"
                              />
                            ) : (
                              <span
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-[#F5F5FF]"
                                style={{ backgroundColor: accentColor }}
                              >
                                {idx + 1}
                              </span>
                            )}
                            <span className="truncate font-semibold text-[#F5F5FF]">
                              {c.username}
                            </span>
                          </div>
                          <p className="mt-1.5 truncate font-mono text-[10px] text-[#A78BFA]">
                            ID:{" "}
                            {c.authorChannelId ||
                              c.platformAccountId ||
                              c.externalCommentId ||
                              c.id}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                      {searchedParticipants.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-start gap-3 rounded-xl border border-[#302D55] bg-[#100F26] p-3 text-xs"
                        >
                          {c.avatarUrl ? (
                            <img
                              src={c.avatarUrl}
                              alt={c.username}
                              className="h-8 w-8 shrink-0 rounded-full object-cover"
                            />
                          ) : (
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-[#F5F5FF]"
                              style={{ backgroundColor: accentColor }}
                            >
                              {c.username.replace("@", "").slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="font-semibold text-[#F5F5FF]">
                                {c.username}
                              </span>
                              <span className="rounded bg-[#1D1B3B] px-1.5 py-0.5 font-mono text-[10px] text-[#A78BFA]">
                                {c.authorChannelId ||
                                  c.platformAccountId ||
                                  c.externalCommentId ||
                                  c.id}
                              </span>
                            </div>
                            <p className="mt-1 break-words text-[#A5A4C4]">
                              {c.commentText}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button
                      variant="outline"
                      onClick={() => setStage("setup")}
                    >
                      Back to Rules
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        triggerCsvDownload(
                          `${platform}-participants-${Date.now()}.csv`,
                          ["Username", "Comment", "CommentedAt", "AccountID", "ProfileURL", "CommentURL"],
                          filteredComments.map((c) => [
                            c.username,
                            c.commentText,
                            c.commentedAt,
                            c.authorChannelId || c.platformAccountId || "",
                            c.profileUrl || "",
                            c.directCommentUrl || "",
                          ])
                        )
                      }
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export CSV
                    </Button>
                    <Button
                      size="lg"
                      disabled={submitting}
                      onClick={() => void handleRunReveal()}
                      className="flex-1"
                      style={{ backgroundColor: accentColor }}
                    >
                      <Sparkles className="h-4 w-4" />
                      {submitting
                        ? "Freezing SHA-256 Pool..."
                        : "Start Giveaway Draw"}
                    </Button>
                  </div>
                </div>
              )}

              {/* STAGE 4: ANIMATED REVEAL (6 INTERACTIVE MODES) */}
              {stage === "revealing" && (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  {animationMode === "countdown" && (
                    <div className="relative flex h-44 w-44 items-center justify-center rounded-full border-4 border-[#232D4B] bg-[#080A12] shadow-[0_0_40px_-10px_rgba(139,92,246,0.75)]">
                      <div
                        className="absolute inset-0 rounded-full border-4 transition-all duration-1000"
                        style={{
                          borderColor: accentColor,
                          clipPath: `inset(0 0 ${
                            ((durationSec - countdownLeft) /
                              Math.max(1, durationSec)) *
                            100
                          }% 0)`,
                        }}
                      />
                      <span className="font-display text-6xl font-bold tabular-nums text-[#F8FAFC]">
                        {countdownLeft}
                      </span>
                    </div>
                  )}

                  {animationMode === "spinning" && (() => {
                    const spinIdx = Math.max(
                      0,
                      raceContenders.findIndex((n) => n === spinningCandidate)
                    );
                    const prevCand =
                      raceContenders[
                        (spinIdx - 1 + Math.max(1, raceContenders.length)) %
                          Math.max(1, raceContenders.length)
                      ] || "@contender";
                    const nextCand =
                      raceContenders[
                        (spinIdx + 1) % Math.max(1, raceContenders.length)
                      ] || "@challenger";
                    return (
                      <div
                        className="w-full max-w-md space-y-2 rounded-2xl border-2 bg-[#080A12] p-6 shadow-[0_0_32px_-8px_rgba(0,229,255,0.45)]"
                        style={{ borderColor: accentColor }}
                      >
                        <p className="font-ui text-xs font-bold tracking-wider text-[#00E5FF] uppercase">
                          🎰 High-Speed Slot Reel · {countdownLeft}s
                        </p>
                        <div className="space-y-1.5 rounded-xl border border-[#232D4B] bg-[#111827] p-3">
                          <p className="truncate text-xs text-[#A5AEC8]/55">
                            {prevCand}
                          </p>
                          <p className="font-display truncate rounded-lg border border-[#00E5FF]/50 bg-[#080A12] py-2.5 text-2xl font-bold text-[#F8FAFC]">
                            {spinningCandidate || "Shuffling..."}
                          </p>
                          <p className="truncate text-xs text-[#A5AEC8]/55">
                            {nextCand}
                          </p>
                        </div>
                      </div>
                    );
                  })()}

                  {animationMode === "wheel" && (
                    <PrizeWheel
                      items={wheelSlices}
                      rotation={wheelRotation}
                      transitionDurationSec={durationSec}
                      spinning
                      size="md"
                      centerLabel={`${countdownLeft}s`}
                    />
                  )}

                  {animationMode === "lootbox" && (
                    <div className="w-full max-w-xl space-y-4">
                      <p className="font-ui text-xs font-bold tracking-wider text-[#FF3CAC] uppercase">
                        🎁 Unlocking Encrypted Winner Vault ({filteredComments.length} Entries) · {countdownLeft}s
                      </p>
                      <div className="grid grid-cols-3 gap-3">
                        {[0, 1, 2].map((crateIdx) => (
                          <motion.div
                            key={crateIdx}
                            animate={{
                              rotate: [0, -3, 3, -2, 0],
                              scale: [1, 1.04, 1],
                            }}
                            transition={{
                              repeat: Infinity,
                              duration: 0.7,
                              delay: crateIdx * 0.14,
                            }}
                            className="flex flex-col items-center justify-center rounded-2xl border border-[#8B5CF6]/60 bg-gradient-to-br from-[#111827] to-[#080A12] p-4 shadow-[0_0_24px_-8px_rgba(255,60,172,0.55)]"
                          >
                            <Gift className="h-8 w-8 text-[#00E5FF]" />
                            <span className="mt-2 font-ui text-[11px] font-bold text-[#F8FAFC]">
                              Vault #{crateIdx + 1}
                            </span>
                          </motion.div>
                        ))}
                      </div>
                      <p className="font-display text-sm font-bold text-[#00E5FF]">
                        Decrypting: {spinningCandidate || "Checking Hash..."}
                      </p>
                      <div className="flex max-h-28 flex-wrap justify-center gap-1.5 overflow-y-auto rounded-xl border border-[#232D4B] bg-[#080A12] p-2.5">
                        {raceContenders.map((name, idx) => (
                          <span
                            key={`vault-${name}-${idx}`}
                            className={`rounded-full border px-2 py-0.5 text-[10px] ${
                              spinningCandidate === name
                                ? "border-[#00E5FF] bg-[#00E5FF]/20 font-bold text-[#F8FAFC]"
                                : "border-[#232D4B] bg-[#111827] text-[#A5AEC8]"
                            }`}
                          >
                            {name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {animationMode === "race" && (
                    <div className="w-full max-w-2xl space-y-3 rounded-2xl border border-[#232D4B] bg-[#080A12] p-5 text-left">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-ui text-xs font-bold tracking-wider text-[#00E5FF] uppercase">
                          🏁 Nitro Sprint ({raceContenders.length}/{filteredComments.length}) · {countdownLeft}s
                        </p>
                        <div className="flex items-center gap-1 text-[10px]">
                          {([12, 25, 50, "all"] as const).map((lim) => (
                            <button
                              key={String(lim)}
                              type="button"
                              onClick={() => setDisplayLimit(lim)}
                              className={`rounded px-2 py-0.5 font-semibold uppercase ${
                                displayLimit === lim
                                  ? "bg-[#00E5FF] text-[#080A12]"
                                  : "bg-[#111827] text-[#A5AEC8] hover:text-[#F8FAFC]"
                              }`}
                            >
                              {lim === "all" ? `All (${filteredComments.length})` : lim}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1.5">
                        {raceContenders.map((name, idx) => {
                          const isWinner = winnerNameSet.has(name.trim().toLowerCase());
                          const seedVal = fnv1aHash(`${drawResult?.id || "r"}:${name}:${idx}`);
                          const finishMax = 44 + (seedVal % 40);
                          // Winner accelerates cleanly late so the lead isn't obvious from frame 1
                          const lanePct = isWinner
                            ? Math.round(12 + Math.pow(progressRatio, 1.15) * 86)
                            : Math.round(10 + Math.sqrt(progressRatio) * finishMax);
                          return (
                            <div key={`${name}-${idx}`} className="space-y-1">
                              <div className="flex justify-between text-[11px]">
                                <span className="font-semibold text-[#F8FAFC]">
                                  <span className="mr-1.5 font-mono text-[10px] text-[#A5AEC8]">
                                    #{idx + 1}
                                  </span>
                                  {name}
                                </span>
                                <span className="font-mono text-[#00E5FF]">
                                  {lanePct}%
                                </span>
                              </div>
                              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#111827]">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] via-[#0EA5E9] to-[#F59E0B] transition-all duration-700"
                                  style={{ width: `${lanePct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {animationMode === "knockout" && (() => {
                    const itemsWithState = raceContenders.map((name, idx) => {
                      const isWinner = winnerNameSet.has(name.trim().toLowerCase());
                      const h = fnv1aHash(`${drawResult?.id || "ko"}:${name}:${idx}`);
                      const waveThreshold = 0.1 + ((h % 800) / 1000); // randomized elimination wave [0.10..0.90)
                      const eliminated = !isWinner && progressRatio > waveThreshold;
                      return { name, idx, isWinner, eliminated };
                    });
                    const aliveCount = itemsWithState.filter((x) => !x.eliminated).length;
                    const knockedOutCount = itemsWithState.length - aliveCount;
                    return (
                      <div className="w-full max-w-2xl space-y-3 rounded-2xl border border-[#232D4B] bg-[#080A12] p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-ui text-xs font-bold tracking-wider text-[#F59E0B] uppercase">
                            ⚡ Knockout Survival · {aliveCount} Left / {knockedOutCount} Out · {countdownLeft}s
                          </p>
                          <div className="flex items-center gap-1 text-[10px]">
                            {([12, 25, 50, "all"] as const).map((lim) => (
                              <button
                                key={`ko-${String(lim)}`}
                                type="button"
                                onClick={() => setDisplayLimit(lim)}
                                className={`rounded px-2 py-0.5 font-semibold uppercase ${
                                  displayLimit === lim
                                    ? "bg-[#F59E0B] text-[#0B0E14]"
                                    : "bg-[#111827] text-[#A5AEC8] hover:text-[#F8FAFC]"
                                }`}
                              >
                                {lim === "all" ? `All (${filteredComments.length})` : lim}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="flex max-h-72 flex-wrap justify-center gap-2 overflow-y-auto pr-1">
                          {itemsWithState.map(({ name, idx, isWinner, eliminated }) => {
                            const finalSurvivorGlow = !eliminated && isWinner && countdownLeft <= 1;
                            return (
                              <span
                                key={`${name}-${idx}`}
                                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-300 ${
                                  eliminated
                                    ? "scale-95 border-red-500/25 bg-red-950/25 text-red-300/35 line-through"
                                    : finalSurvivorGlow
                                    ? "scale-105 border-[#F59E0B] bg-[#F59E0B]/20 text-[#FEF3C7] shadow-[0_0_20px_-4px_rgba(245,158,11,0.7)]"
                                    : "border-[#0EA5E9]/50 bg-[#12161F] text-[#F4F6FB]"
                                }`}
                              >
                                {name}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  <p className="mt-5 text-xs text-[#A5AEC8]">
                    Sampling cryptographically from {filteredComments.length} plotted
                    entries...
                  </p>
                </div>
              )}

              {/* STAGE 5: WINNERS + SUBSTITUTES REVEAL */}
              {stage === "winners" && drawResult && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display flex items-center gap-2 text-xl font-bold text-[#F5F5FF]">
                      <Trophy className="h-5 w-5 text-[#A78BFA]" />
                      Verified Winners
                    </h3>
                    <Badge variant="success">
                      <ShieldCheck className="mr-1 h-3 w-3" />
                      SHA-256 Auditable
                    </Badge>
                  </div>

                  <div className="space-y-2.5">
                    {drawResult.winners
                      .slice(0, revealedCount || drawResult.winners.length)
                      .map((w) => (
                        <motion.div
                          key={w.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="rounded-xl border border-[#302D55] bg-[#100F26] p-4"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <span
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-[#F5F5FF]"
                                style={{ backgroundColor: accentColor }}
                              >
                                {w.rank}
                              </span>
                              {w.avatarUrl && (
                                <img
                                  src={w.avatarUrl}
                                  alt={w.username}
                                  className="h-9 w-9 rounded-full object-cover"
                                />
                              )}
                              <div>
                                <p className="font-display text-base font-bold text-[#F5F5FF]">
                                  {w.username}
                                </p>
                                <p className="text-[11px] text-[#A5A4C4]">
                                  {w.prizeTitle || drawResult.prizeTitle} · Cert{" "}
                                  <span className="font-mono text-[#A78BFA]">
                                    {w.certificateCode}
                                  </span>
                                </p>
                              </div>
                            </div>
                            {w.platformAccountId && (
                              <Badge variant="neutral">
                                ID: {w.platformAccountId.slice(0, 12)}
                              </Badge>
                            )}
                          </div>
                          <p className="mt-2 rounded-lg border border-[#302D55] bg-[#171632] px-3 py-2 text-xs text-[#A5A4C4]">
                            &ldquo;{w.winningComment}&rdquo;
                          </p>
                          <WinnerCheckActions
                            winner={w}
                            platform={platform}
                            sourceUrl={sourceUrl}
                            hostChannelId={hostChannelId}
                            autoCheck
                            canPromoteSubstitute={Boolean(
                              drawResult.substitutes &&
                                drawResult.substitutes.length > 0
                            )}
                            onPromoteSubstitute={(winnerId) => {
                              if (
                                !drawResult.substitutes ||
                                drawResult.substitutes.length === 0
                              ) {
                                return;
                              }
                              const [nextSub, ...restSubs] =
                                drawResult.substitutes;
                              const updated: GiveawayDrawLog = {
                                ...drawResult,
                                winners: drawResult.winners.map((item) =>
                                  item.id === winnerId
                                    ? {
                                        ...nextSub,
                                        rank: item.rank,
                                        prizeTitle: item.prizeTitle,
                                        isSubstitute: false,
                                      }
                                    : item
                                ),
                                substitutes: restSubs,
                              };
                              setDrawResult(updated);
                              onDrawCompleted?.(updated);
                              toast({
                                title: "Substitute promoted",
                                description: `${nextSub.username} promoted to Winner #${w.rank}.`,
                                type: "success",
                              });
                            }}
                          />
                        </motion.div>
                      ))}
                  </div>

                  {pickOneByOne &&
                    revealedCount < drawResult.winners.length && (
                      <Button
                        className="w-full"
                        style={{ backgroundColor: accentColor }}
                        onClick={() => setRevealedCount((c) => c + 1)}
                      >
                        Reveal Winner #{revealedCount + 1}
                      </Button>
                    )}

                  {/* Backup Substitutes */}
                  {drawResult.substitutes &&
                    drawResult.substitutes.length > 0 && (
                      <div className="space-y-2 rounded-xl border border-[#302D55] bg-[#1D1B3B] p-4">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F5FF]">
                          <Award className="h-4 w-4 text-[#A78BFA]" />
                          Backup Substitutes ({drawResult.substitutes.length})
                        </p>
                        {drawResult.substitutes.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between rounded-lg border border-[#302D55] bg-[#100F26] px-3 py-2 text-xs"
                          >
                            <span className="font-medium text-[#F5F5FF]">
                              Sub #{s.rank}: {s.username}
                            </span>
                            <span className="font-mono text-[10px] text-[#A78BFA]">
                              {s.certificateCode}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                  <div className="flex flex-wrap gap-2.5 pt-2">
                    <Button
                      variant="outline"
                      disabled={submitting}
                      onClick={() => {
                        const justWon = drawResult.winners.map((w) => w.username);
                        const nextExcl = Array.from(
                          new Set([...rerollExcludedUsers, ...justWon])
                        );
                        setRerollExcludedUsers(nextExcl);
                        void handleRunReveal(nextExcl);
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reroll Winner(s)
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setStage("setup")}
                    >
                      Rules
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setStage("participants")}
                    >
                      <Users className="h-3.5 w-3.5" />
                      Plotted ({filteredComments.length})
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        triggerCsvDownload(
                          `${platform}-winners-${drawResult.id}.csv`,
                          ["Rank", "Username", "Prize", "CertificateCode", "WinningComment", "ProfileURL", "CommentURL"],
                          drawResult.winners.map((w) => [
                            w.rank,
                            w.username,
                            w.prizeTitle || drawResult.prizeTitle,
                            w.certificateCode,
                            w.winningComment,
                            w.profileUrl || "",
                            w.directCommentUrl || "",
                          ])
                        )
                      }
                    >
                      <Download className="h-3.5 w-3.5" />
                      Report CSV
                    </Button>
                    <Link
                      href={`/winners/${drawResult.id}`}
                      className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-[#F5F5FF]"
                      style={{ backgroundColor: accentColor }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Certificate
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
