"use client";

import React from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Gamepad2,
  Hash,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Shuffle,
  Sparkles,
  Swords,
  Trophy,
  Upload,
  Users,
  Zap,
} from "lucide-react";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Textarea,
  ToggleSwitch,
} from "@/components/ui/primitives";
import { WinnerCertificateCard } from "@/components/giveaways/WinnerCertificateCard";
import { GiveawayLaunchProfileBar } from "@/components/giveaways/GiveawayLaunchProfileBar";
import { GiveawayFlowModal } from "@/components/giveaways/GiveawayFlowModal";
import { DiscordConnectPanel } from "@/components/discord/DiscordConnectPanel";
import { PrizeWheel, buildWheelDisplaySlices } from "@/components/tools/PrizeWheel";
import { triggerCsvDownload } from "@/lib/csv";
import { extractNumberFromText, type RankedGuessEntry } from "@/lib/discord-guess";
import { DEFAULT_GAMES } from "@/lib/games";
import { useToast } from "@/components/ui/toast";
import type { GiveawayComment, GiveawayDrawLog } from "@/lib/types";

type DiscordGameMode =
  | "guess_number"
  | "chat_raffle"
  | "trivia_drop"
  | "discord_wheel"
  | "squad_teams";

const GAME_MODES: Array<{
  id: DiscordGameMode;
  label: string;
  desc: string;
  icon: React.ReactNode;
  accent: string;
}> = [
  {
    id: "guess_number",
    label: "Guess the Number",
    desc: "Provably fair secret RNG target · Closest or Exact wins",
    icon: <Hash className="h-4 w-4" />,
    accent: "from-[#8B5CF6] to-[#22D3EE]",
  },
  {
    id: "chat_raffle",
    label: "Chat / Reaction Draw",
    desc: "Discord channel messages or reaction emoji raffle",
    icon: <Sparkles className="h-4 w-4" />,
    accent: "from-[#EC4899] to-[#8B5CF6]",
  },
  {
    id: "trivia_drop",
    label: "Trivia / Word Drop",
    desc: "Filter exact secret word/answer from Discord chat",
    icon: <Zap className="h-4 w-4" />,
    accent: "from-[#22D3EE] to-[#10B981]",
  },
  {
    id: "discord_wheel",
    label: "Auto-Remove Wheel",
    desc: "Bright spinning wheel that eliminates picked winners",
    icon: <RotateCw className="h-4 w-4" />,
    accent: "from-[#F59E0B] to-[#EC4899]",
  },
  {
    id: "squad_teams",
    label: "Squads & All Games",
    desc: "Randomize Discord teams + jump to all 9 arena games",
    icon: <Swords className="h-4 w-4" />,
    accent: "from-[#6366F1] to-[#22D3EE]",
  },
];

const SQUAD_COLORS = [
  { name: "Neon Violet Squad", border: "border-[#8B5CF6]/55", text: "text-[#C4B5FD]" },
  { name: "Electric Cyan Squad", border: "border-[#22D3EE]/55", text: "text-[#22D3EE]" },
  { name: "Hyper Pink Squad", border: "border-[#EC4899]/55", text: "text-[#F472B6]" },
  { name: "Apex Gold Squad", border: "border-[#F59E0B]/55", text: "text-[#FCD34D]" },
];

export default function DiscordGiveawayPage() {
  const { toast } = useToast();
  const [activeMode, setActiveMode] = React.useState<DiscordGameMode>("guess_number");
  const [giveawayTitle, setGiveawayTitle] = React.useState("Discord Nitro & Arena Drop");
  const [prizeTitle, setPrizeTitle] = React.useState("Discord Nitro + 500 Gems");

  // Live Discord Bot API fetcher
  const [botConfigured, setBotConfigured] = React.useState(false);
  const [channelOrUrl, setChannelOrUrl] = React.useState("");
  const [customBotToken, setCustomBotToken] = React.useState("");
  const [fetchMode, setFetchMode] = React.useState<"messages" | "reactions">("messages");
  const [reactionEmoji, setReactionEmoji] = React.useState("🎉");
  const [showBotTokenBox, setShowBotTokenBox] = React.useState(false);
  const [fetchingDiscord, setFetchingDiscord] = React.useState(false);

  // Entry Input & Participants Board
  const [rawBoardText, setRawBoardText] = React.useState(
    "@AaravGG: 42\n@NovaQueen: 67\n@KaelenRoot: 19\n@ThorneHydra: 73\n@ValkyrieTH17: 55\n@MehtaPlays: 88"
  );
  const [quickUser, setQuickUser] = React.useState("");
  const [quickEntry, setQuickEntry] = React.useState("");
  const [deduplicateUsers, setDeduplicateUsers] = React.useState(true);
  const [winnerCount, setWinnerCount] = React.useState(1);

  // Guess-the-Number state
  const [minNum, setMinNum] = React.useState(1);
  const [maxNum, setMaxNum] = React.useState(100);
  const [guessRule, setGuessRule] = React.useState<"closest_wins" | "exact_only">("closest_wins");
  const [manualSecret, setManualSecret] = React.useState("");
  const [sealedToken, setSealedToken] = React.useState<string | null>(null);
  const [commitmentSha256, setCommitmentSha256] = React.useState<string | null>(null);
  const [sealing, setSealing] = React.useState(false);
  const [solvingGuess, setSolvingGuess] = React.useState(false);
  const [revealedTarget, setRevealedTarget] = React.useState<number | null>(null);
  const [rankedGuesses, setRankedGuesses] = React.useState<RankedGuessEntry[]>([]);

  // Trivia & Chat Raffle state
  const [triviaAnswer, setTriviaAnswer] = React.useState("");
  const [requiredKeyword, setRequiredKeyword] = React.useState("");
  const [flowOpen, setFlowOpen] = React.useState(false);

  // Wheel state
  const [wheelRotation, setWheelRotation] = React.useState(0);
  const [wheelSpinning, setWheelSpinning] = React.useState(false);
  const [autoRemoveWheel, setAutoRemoveWheel] = React.useState(true);
  const [wheelWinner, setWheelWinner] = React.useState<string | null>(null);
  const [pendingDiscordWinner, setPendingDiscordWinner] = React.useState<string | null>(null);

  // Squads state
  const [teamCount, setTeamCount] = React.useState(2);
  const [generatedTeams, setGeneratedTeams] = React.useState<string[][]>([]);

  // Draw Result & Copy
  const [drawResult, setDrawResult] = React.useState<GiveawayDrawLog | null>(null);
  const [copiedMsg, setCopiedMsg] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/giveaways/discord/comments")
      .then((r) => r.json())
      .then((d) => setBotConfigured(Boolean(d?.configured)))
      .catch(() => {});
  }, []);

  // Parse pasted/imported Discord lines (`@user: text`, `@user, text`, `@user - text`, or `@user 42`)
  const parsedParticipants: GiveawayComment[] = React.useMemo(() => {
    const lines = rawBoardText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const out: GiveawayComment[] = [];
    lines.forEach((line, idx) => {
      let username = "";
      let content = "";

      if (line.includes(":")) {
        const colonIdx = line.indexOf(":");
        username = line.slice(0, colonIdx).trim();
        content = line.slice(colonIdx + 1).trim();
      } else if (line.includes(",")) {
        const [u, ...rest] = line.split(",");
        username = (u || "").trim();
        content = rest.join(",").trim();
      } else if (line.includes("—") || line.includes(" - ")) {
        const parts = line.split(/\s*(?:—|-)\s*/);
        username = (parts[0] || "").trim();
        content = parts.slice(1).join(" - ").trim();
      } else {
        const parts = line.split(/\s+/);
        username = (parts[0] || "").trim();
        content = parts.slice(1).join(" ").trim();
      }

      const cleanUser = (username || `discord_user_${idx + 1}`).replace(/^@+/, "");
      out.push({
        id: `dc-${idx}-${cleanUser}`,
        username: `@${cleanUser}`,
        commentText: content || "Joined Discord event",
        commentedAt: "2026-01-01T00:00:00.000Z",
      });
    });

    return out;
  }, [rawBoardText]);

  const parsedGuessesCount = React.useMemo(
    () =>
      parsedParticipants.filter((p) => {
        const n = extractNumberFromText(p.commentText);
        return n !== null && n >= minNum && n <= maxNum;
      }).length,
    [parsedParticipants, minNum, maxNum]
  );

  const triviaMatches = React.useMemo(() => {
    const ans = triviaAnswer.trim().toLowerCase();
    if (!ans) return parsedParticipants;
    return parsedParticipants.filter((p) =>
      p.commentText.toLowerCase().includes(ans)
    );
  }, [parsedParticipants, triviaAnswer]);

  const handleFetchFromDiscord = async () => {
    if (!channelOrUrl.trim()) return;
    setFetchingDiscord(true);
    try {
      const res = await fetch("/api/giveaways/discord/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          urlOrChannel: channelOrUrl,
          mode: fetchMode,
          emoji: reactionEmoji,
          botToken: customBotToken.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Discord API error",
          description: data.error || "Check Channel ID / Bot Token.",
          type: "error",
        });
        return;
      }
      if (data.configured === false) {
        setShowBotTokenBox(true);
        toast({
          title: "Discord Bot Token Needed",
          description: data.message,
          type: "info",
        });
        return;
      }
      const incoming = (data.comments || []) as GiveawayComment[];
      if (incoming.length === 0) {
        toast({
          title: "No entries found",
          description: "No messages or reactions matched in that Discord channel.",
          type: "info",
        });
        return;
      }
      setRawBoardText(
        incoming.map((c) => `${c.username}: ${c.commentText}`).join("\n")
      );
      toast({
        title: `Loaded ${incoming.length} Discord entries`,
        description: `Imported via Discord REST API (${data.mode}).`,
        type: "success",
      });
    } finally {
      setFetchingDiscord(false);
    }
  };

  const handleAddQuickEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const u = quickUser.trim().replace(/^@+/, "");
    if (!u) return;
    const entryVal =
      quickEntry.trim() ||
      (activeMode === "guess_number"
        ? String(Math.floor((minNum + maxNum) / 2))
        : "Joined");
    setRawBoardText((prev) =>
      prev.trim() ? `${prev.trim()}\n@${u}: ${entryVal}` : `@${u}: ${entryVal}`
    );
    setQuickUser("");
    setQuickEntry("");
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRawBoardText(reader.result);
        toast({
          title: "Discord list imported",
          description: `Loaded entries from ${file.name}.`,
          type: "success",
        });
      }
    };
    reader.readAsText(file);
  };

  const handleSealSecretNumber = async () => {
    setSealing(true);
    try {
      const res = await fetch("/api/giveaways/discord/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "seal_secret",
          min: minNum,
          max: maxNum,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Invalid range",
          description: data.error,
          type: "error",
        });
        return;
      }
      setSealedToken(data.sealedToken);
      setCommitmentSha256(data.commitmentSha256);
      setManualSecret("");
      setRevealedTarget(null);
      toast({
        title: "Secret Number Sealed!",
        description: `SHA-256 Commitment locked for range ${minNum}–${maxNum}. Collect guesses then click Reveal & Pick Winner.`,
        type: "success",
      });
    } finally {
      setSealing(false);
    }
  };

  const handleSolveGuess = async () => {
    if (parsedParticipants.length === 0) {
      toast({ title: "Add participant guesses first", type: "error" });
      return;
    }
    setSolvingGuess(true);
    try {
      const res = await fetch("/api/giveaways/discord/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "solve_guess",
          min: minNum,
          max: maxNum,
          rule: guessRule,
          winnerCount,
          deduplicateUsers,
          giveawayTitle,
          prizeTitle,
          sealedToken: sealedToken || undefined,
          manualTarget: manualSecret.trim() || undefined,
          entries: parsedParticipants.map((p) => ({
            id: p.id,
            username: p.username,
            commentText: p.commentText,
            commentedAt: p.commentedAt,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (typeof data.targetNumber === "number") {
          setRevealedTarget(data.targetNumber);
        }
        toast({
          title: "Guess round result",
          description: data.error,
          type: "error",
        });
        return;
      }
      setRevealedTarget(data.targetNumber);
      setRankedGuesses(data.rankedEntries || []);
      setDrawResult(data.draw);
      setSealedToken(null);
      confetti({
        particleCount: 85,
        spread: 75,
        colors: ["#8B5CF6", "#22D3EE", "#EC4899", "#F59E0B"],
      });
      toast({
        title: `Secret Number Was ${data.targetNumber}!`,
        description: `Winner: ${data.draw.winners
          .map((w: { username: string }) => w.username)
          .join(", ")}`,
        type: "success",
      });
    } finally {
      setSolvingGuess(false);
    }
  };

  const handleSpinDiscordWheel = async () => {
    const names = parsedParticipants.map((p) => p.username);
    if (names.length < 2 || wheelSpinning) {
      if (names.length === 1) {
        setWheelWinner(names[0]);
        if (autoRemoveWheel) setRawBoardText("");
        confetti({ particleCount: 70, spread: 70 });
        return;
      }
      toast({ title: "Add at least 2 participants", type: "error" });
      return;
    }

    setWheelSpinning(true);
    setWheelWinner(null);
    setPendingDiscordWinner(null);
    try {
      const res = await fetch("/api/random-tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "names", items: names, count: 1 }),
      });
      const data = await res.json();
      const chosen = data.winners?.[0];
      if (!chosen) {
        setWheelSpinning(false);
        return;
      }
      const display = buildWheelDisplaySlices(names, 130, [chosen.value]);
      const foundIdx = display.findIndex(
        (v) => v.trim().toLowerCase() === chosen.value.trim().toLowerCase()
      );
      const dispIdx = foundIdx >= 0 ? foundIdx : Math.min(display.length - 1, chosen.index);
      const sliceAngle = 360 / Math.max(1, display.length);
      const centerAngle = dispIdx * sliceAngle + sliceAngle / 2;
      const finalRot =
        wheelRotation - (wheelRotation % 360) + 360 * 5 + (360 - centerAngle);
      setPendingDiscordWinner(chosen.value);
      setWheelRotation(finalRot);

      setTimeout(() => {
        setWheelWinner(chosen.value);
        confetti({
          particleCount: 75,
          spread: 70,
          colors: ["#8B5CF6", "#22D3EE", "#EC4899", "#F59E0B"],
        });
        if (autoRemoveWheel) {
          setTimeout(() => {
            setRawBoardText((prev) => {
              const lines = prev
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter(Boolean);
              const idx = lines.findIndex((l) =>
                l.toLowerCase().startsWith(chosen.value.toLowerCase())
              );
              if (idx !== -1) lines.splice(idx, 1);
              return lines.join("\n");
            });
            setWheelSpinning(false);
          }, 650);
        } else {
          setWheelSpinning(false);
        }
      }, 3200);
    } catch {
      setWheelSpinning(false);
    }
  };

  const handleGenerateTeams = async () => {
    if (parsedParticipants.length < 2) {
      toast({ title: "Add at least 2 players to form teams", type: "error" });
      return;
    }
    const res = await fetch("/api/random-tools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "names",
        items: parsedParticipants.map((p) => p.username),
        count: parsedParticipants.length,
      }),
    });
    const data = await res.json();
    const shuffled: string[] = (data.winners || []).map(
      (w: { value: string }) => w.value
    );
    const buckets: string[][] = Array.from(
      { length: Math.min(4, Math.max(2, teamCount)) },
      () => []
    );
    shuffled.forEach((player, i) => {
      buckets[i % buckets.length].push(player);
    });
    setGeneratedTeams(buckets);
    toast({
      title: "Discord squads randomized!",
      description: `Balanced ${shuffled.length} players into ${buckets.length} squads.`,
      type: "success",
    });
  };

  const handleCopyDiscordAnnouncement = async () => {
    if (!drawResult) return;
    const text = [
      `🎉 **${drawResult.giveawayTitle.toUpperCase()} — WINNER ANNOUNCEMENT** 🎉`,
      `🏆 **Prize:** ${drawResult.prizeTitle}`,
      revealedTarget !== null ? `🔢 **Secret Number:** \`${revealedTarget}\`` : null,
      ...drawResult.winners.map(
        (w) => `🥇 **#${w.rank} ${w.username}** — ${w.winningComment} (\`${w.certificateCode}\`)`
      ),
      `✅ **SHA-256 Proof:** \`${drawResult.snapshotSha256.slice(0, 16)}...\``,
    ]
      .filter(Boolean)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg(true);
      toast({
        title: "Copied Discord announcement!",
        description: "Paste directly into your Discord #giveaways channel.",
        type: "success",
      });
      setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      toast({ title: "Copy failed", type: "error" });
    }
  };

  return (
    <AppShell
      title="Discord Giveaway & Mini-Games"
      subtitle="Guess the Number, Trivia Drops, Reaction Raffles, Auto-Remove Wheel & All Discord Arena Games"
    >
      <GiveawayLaunchProfileBar
        giveawayKey="gw-dc-live"
        giveawayTitle={giveawayTitle}
        prizeTitle={prizeTitle}
        platform="discord"
      />

      {/* Game Mode Selector Strip */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        {GAME_MODES.map((m) => {
          const active = activeMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMode(m.id)}
              className={`group relative overflow-hidden rounded-2xl border p-3.5 text-left transition-all ${
                active
                  ? "border-[#22D3EE] bg-[#15182B] shadow-[0_12px_30px_-10px_rgba(34,211,238,0.45)]"
                  : "border-[#242C4A] bg-[#101426] hover:border-[#8B5CF6]/70 hover:bg-[#15182B]"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${m.accent} text-[#F8FAFC] shadow-sm`}
                >
                  {m.icon}
                </span>
                <span className="font-display text-xs font-bold text-[#F8FAFC]">
                  {m.label}
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-snug text-[#A5AEC8]">
                {m.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Split: Left Active Game Stage + Right Discord Participants & Bot Import */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (7 cols): Interactive Game Controls */}
        <div className="space-y-6 lg:col-span-7">
          {activeMode === "guess_number" && (
            <Card className="border-[#8B5CF6]/45 bg-[#15182B] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F8FAFC]">
                  <Hash className="h-5 w-5 text-[#22D3EE]" />
                  Guess the Number Arena
                </h2>
                <Badge variant="primary">
                  {parsedGuessesCount} Valid Guesses ({minNum}–{maxNum})
                </Badge>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="dc-min" className="mb-1.5 block text-xs text-[#A5AEC8]">
                    Min Number
                  </label>
                  <Input
                    id="dc-min"
                    type="number"
                    value={minNum}
                    onChange={(e) => setMinNum(Number(e.target.value || 1))}
                  />
                </div>
                <div>
                  <label htmlFor="dc-max" className="mb-1.5 block text-xs text-[#A5AEC8]">
                    Max Number
                  </label>
                  <Input
                    id="dc-max"
                    type="number"
                    value={maxNum}
                    onChange={(e) => setMaxNum(Number(e.target.value || 100))}
                  />
                </div>
                <div>
                  <label htmlFor="dc-rule" className="mb-1.5 block text-xs text-[#A5AEC8]">
                    Win Condition
                  </label>
                  <Select
                    id="dc-rule"
                    value={guessRule}
                    onChange={(e) =>
                      setGuessRule(
                        e.target.value === "exact_only"
                          ? "exact_only"
                          : "closest_wins"
                      )
                    }
                  >
                    <option value="closest_wins">Closest Number Wins</option>
                    <option value="exact_only">Exact Match Only</option>
                  </Select>
                </div>
              </div>

              {/* Sealed Secret Number Box */}
              <div className="mt-4 rounded-2xl border border-[#22D3EE]/35 bg-[#101426] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC]">
                      <Lock className="h-3.5 w-3.5 text-[#22D3EE]" />
                      Step 1: Seal Secret Number (or enter manually)
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#A5AEC8]">
                      Generates a hidden server-side number with a provable SHA-256 hash before guesses are locked.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={sealing}
                    onClick={handleSealSecretNumber}
                  >
                    {sealing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <KeyRound className="h-3.5 w-3.5 text-[#22D3EE]" />
                    )}
                    {sealedToken ? "Re-Seal Random Target" : "Generate Sealed Target"}
                  </Button>
                </div>

                {commitmentSha256 && (
                  <div className="mt-3 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 px-3 py-2 text-[11px] text-emerald-200">
                    <span className="font-semibold">Sealed Hash Ready: </span>
                    <code className="break-all font-mono">{commitmentSha256.slice(0, 32)}...</code>
                  </div>
                )}

                <div className="mt-3">
                  <label htmlFor="dc-manual-target" className="mb-1 block text-[11px] text-[#A5AEC8]">
                    Or Type Custom Target Number (optional if using Sealed Target)
                  </label>
                  <Input
                    id="dc-manual-target"
                    type="number"
                    value={manualSecret}
                    onChange={(e) => {
                      setManualSecret(e.target.value);
                      if (e.target.value.trim()) {
                        setSealedToken(null);
                        setCommitmentSha256(null);
                      }
                    }}
                    placeholder="Leave blank to draw randomly on reveal"
                  />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <Button
                  size="lg"
                  disabled={solvingGuess || parsedGuessesCount === 0}
                  onClick={handleSolveGuess}
                  className="flex-1"
                >
                  {solvingGuess ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trophy className="h-4 w-4" />
                  )}
                  {sealedToken
                    ? "Reveal Sealed Number & Crown Winner"
                    : "Pick Secret Number & Winner"}
                </Button>
              </div>

              {revealedTarget !== null && (
                <div className="mt-5 rounded-2xl border border-[#EC4899]/45 bg-gradient-to-br from-[#8B5CF6]/20 via-[#15182B] to-[#22D3EE]/15 p-5 text-center">
                  <p className="text-[11px] font-semibold tracking-widest text-[#22D3EE] uppercase">
                    Revealed Mystery Number
                  </p>
                  <p className="font-display mt-1 text-5xl font-bold tabular-nums text-[#F8FAFC]">
                    {revealedTarget}
                  </p>
                  {rankedGuesses.length > 0 && (
                    <div className="mt-4 max-h-48 space-y-1.5 overflow-y-auto text-left text-xs">
                      {rankedGuesses.slice(0, 8).map((rg, idx) => (
                        <div
                          key={rg.id}
                          className="flex items-center justify-between rounded-xl border border-[#242C4A] bg-[#101426]/90 px-3 py-2"
                        >
                          <span className="font-semibold text-[#F8FAFC]">
                            #{idx + 1} {rg.username}
                          </span>
                          <span className="font-mono text-[#22D3EE]">
                            Guessed {rg.guess} (Diff: {rg.distance})
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Card>
          )}

          {(activeMode === "chat_raffle" || activeMode === "trivia_drop") && (
            <Card className="border-[#EC4899]/40 bg-[#15182B] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F8FAFC]">
                  {activeMode === "trivia_drop" ? (
                    <Zap className="h-5 w-5 text-[#22D3EE]" />
                  ) : (
                    <Sparkles className="h-5 w-5 text-[#EC4899]" />
                  )}
                  {activeMode === "trivia_drop"
                    ? "Fastest Trivia / Word Drop Picker"
                    : "Discord Chat & Reaction Raffle"}
                </h2>
                <Badge variant="success">
                  {activeMode === "trivia_drop"
                    ? `${triviaMatches.length} Matched`
                    : `${parsedParticipants.length} Loaded`}
                </Badge>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="dc-title" className="mb-1.5 block text-xs text-[#A5AEC8]">
                    Giveaway Title
                  </label>
                  <Input
                    id="dc-title"
                    value={giveawayTitle}
                    onChange={(e) => setGiveawayTitle(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="dc-prize" className="mb-1.5 block text-xs text-[#A5AEC8]">
                    Prize
                  </label>
                  <Input
                    id="dc-prize"
                    value={prizeTitle}
                    onChange={(e) => setPrizeTitle(e.target.value)}
                  />
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="dc-kw" className="mb-1.5 block text-xs text-[#A5AEC8]">
                    {activeMode === "trivia_drop"
                      ? "Winning Trivia Answer / Word"
                      : "Required Keyword (Optional)"}
                  </label>
                  <Input
                    id="dc-kw"
                    value={activeMode === "trivia_drop" ? triviaAnswer : requiredKeyword}
                    onChange={(e) =>
                      activeMode === "trivia_drop"
                        ? setTriviaAnswer(e.target.value)
                        : setRequiredKeyword(e.target.value)
                    }
                    placeholder={
                      activeMode === "trivia_drop" ? "e.g. TH17 or Victory" : "e.g. #nitro"
                    }
                  />
                </div>
                <div>
                  <label htmlFor="dc-wincnt" className="mb-1.5 block text-xs text-[#A5AEC8]">
                    Number of Winners
                  </label>
                  <Input
                    id="dc-wincnt"
                    type="number"
                    min={1}
                    max={25}
                    value={winnerCount}
                    onChange={(e) => setWinnerCount(Number(e.target.value || 1))}
                  />
                </div>
              </div>

              <div className="mt-5">
                <Button
                  size="lg"
                  disabled={
                    (activeMode === "trivia_drop"
                      ? triviaMatches.length
                      : parsedParticipants.length) === 0
                  }
                  onClick={() => setFlowOpen(true)}
                  className="w-full"
                >
                  <Sparkles className="h-4 w-4" />
                  Launch Giveaway Popup &amp; Pick Winner
                </Button>
              </div>
            </Card>
          )}

          {activeMode === "discord_wheel" && (
            <Card className="flex flex-col items-center border-[#F59E0B]/40 bg-[#15182B] p-6 text-center">
              <div className="mb-4 flex w-full flex-wrap items-center justify-between gap-2">
                <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F8FAFC]">
                  <RotateCw className="h-5 w-5 text-[#22D3EE]" />
                  Discord Elimination Wheel ({parsedParticipants.length})
                </h2>
                <div className="w-60 text-left">
                  <ToggleSwitch
                    id="dc-wheel-autoremove"
                    label="Auto-remove winner"
                    checked={autoRemoveWheel}
                    onChange={setAutoRemoveWheel}
                  />
                </div>
              </div>

              <PrizeWheel
                items={parsedParticipants.map((p) => p.username)}
                maxSlices={130}
                rotation={wheelRotation}
                spinning={wheelSpinning}
                transitionDurationSec={3.2}
                size="md"
                guaranteedWinners={pendingDiscordWinner ? [pendingDiscordWinner] : undefined}
              />

              {wheelWinner && (
                <div className="mt-5 rounded-2xl border border-[#22D3EE]/50 bg-[#101426] px-6 py-3">
                  <Badge variant="success">Discord Wheel Winner</Badge>
                  <p className="font-display mt-1 text-2xl font-bold text-[#F8FAFC]">
                    {wheelWinner}
                  </p>
                </div>
              )}

              <Button
                size="lg"
                disabled={wheelSpinning || parsedParticipants.length === 0}
                onClick={handleSpinDiscordWheel}
                className="mt-6"
              >
                <RotateCw className={wheelSpinning ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
                {wheelSpinning
                  ? "Spinning Discord Pool..."
                  : `Spin Wheel (${parsedParticipants.length} entries)`}
              </Button>
            </Card>
          )}

          {activeMode === "squad_teams" && (
            <div className="space-y-6">
              <Card className="border-[#22D3EE]/40 bg-[#15182B] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F8FAFC]">
                      <Users className="h-5 w-5 text-[#22D3EE]" />
                      Discord Squad / Lobby Team Builder
                    </h2>
                    <p className="mt-1 text-xs text-[#A5AEC8]">
                      Randomly split your Discord participants into balanced gaming squads via `crypto.randomInt`.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={teamCount}
                      onChange={(e) => setTeamCount(Number(e.target.value))}
                      className="w-32"
                    >
                      <option value={2}>2 Squads</option>
                      <option value={3}>3 Squads</option>
                      <option value={4}>4 Squads</option>
                    </Select>
                    <Button onClick={handleGenerateTeams}>
                      <Shuffle className="h-4 w-4" />
                      Build Squads
                    </Button>
                  </div>
                </div>

                {generatedTeams.length > 0 && (
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    {generatedTeams.map((squad, idx) => {
                      const style = SQUAD_COLORS[idx % SQUAD_COLORS.length];
                      return (
                        <div
                          key={style.name}
                          className={`rounded-2xl border ${style.border} bg-[#101426] p-4`}
                        >
                          <p className={`font-display text-sm font-bold ${style.text}`}>
                            {style.name} ({squad.length})
                          </p>
                          <ul className="mt-2 space-y-1 text-xs text-[#F8FAFC]">
                            {squad.map((m) => (
                              <li key={m}>• {m}</li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              <Card className="border-[#8B5CF6]/40 bg-[#15182B] p-6">
                <h3 className="font-display flex items-center gap-2 text-base font-bold text-[#F8FAFC]">
                  <Gamepad2 className="h-5 w-5 text-[#EC4899]" />
                  All Discord Arena Games
                </h3>
                <p className="mt-1 text-xs text-[#A5AEC8]">
                  Launch community brackets, clan wars, or custom rooms right after picking winners:
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {DEFAULT_GAMES.map((game) => (
                    <Link
                      key={game.slug}
                      href={game.route}
                      className="rounded-xl border border-[#242C4A] bg-[#101426] p-3 text-xs transition-all hover:border-[#22D3EE] hover:bg-[#1D2340]"
                    >
                      <p className="font-display font-bold text-[#F8FAFC]">{game.name}</p>
                      <p className="mt-0.5 line-clamp-1 text-[10px] text-[#A5AEC8]">
                        {game.modes}
                      </p>
                    </Link>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {drawResult && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#22D3EE]/40 bg-[#15182B] px-4 py-3">
                <span className="text-xs font-medium text-[#F8FAFC]">
                  Ready to post in Discord? Copy formatted announcement:
                </span>
                <Button size="sm" variant="secondary" onClick={handleCopyDiscordAnnouncement}>
                  {copiedMsg ? (
                    <Check className="h-3.5 w-3.5 text-[#22C55E]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#22D3EE]" />
                  )}
                  Copy Discord Winner Post
                </Button>
              </div>
              <WinnerCertificateCard
                draw={drawResult}
                triggerConfetti
                backHref="/giveaways/discord"
              />
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (5 cols): Discord Channel Fetcher + Guess/Chat Board */}
        <div className="space-y-6 lg:col-span-5">
          <Card className="border-[#242C4A] bg-[#15182B] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#F8FAFC]">
                <DiscordIcon className="h-4.5 w-4.5 text-[#818CF8]" />
                Discord Bot / Message Import
              </h2>
              <Badge variant={botConfigured ? "success" : "neutral"}>
                {botConfigured ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    Bot Connected
                  </>
                ) : (
                  "Paste / Optional Token"
                )}
              </Badge>
            </div>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={fetchMode}
                  onChange={(e) =>
                    setFetchMode(
                      e.target.value === "reactions" ? "reactions" : "messages"
                    )
                  }
                >
                  <option value="messages">Channel Chat Messages</option>
                  <option value="reactions">Message Emoji Reactions</option>
                </Select>
                {fetchMode === "reactions" ? (
                  <Input
                    value={reactionEmoji}
                    onChange={(e) => setReactionEmoji(e.target.value)}
                    placeholder="🎉"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowBotTokenBox((v) => !v)}
                    className="rounded-xl border border-[#242C4A] bg-[#101426] px-3 text-xs font-medium text-[#22D3EE] hover:border-[#22D3EE]"
                  >
                    {showBotTokenBox ? "Hide Bot Token" : "Use Bot Token"}
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <Input
                  value={channelOrUrl}
                  onChange={(e) => setChannelOrUrl(e.target.value)}
                  placeholder="discord.com/channels/... or Channel ID"
                />
                <Button
                  onClick={handleFetchFromDiscord}
                  disabled={fetchingDiscord || !channelOrUrl.trim()}
                  className="shrink-0"
                >
                  {fetchingDiscord ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  Fetch
                </Button>
              </div>

              {(showBotTokenBox || fetchMode === "reactions") && (
                <Input
                  type="password"
                  value={customBotToken}
                  onChange={(e) => setCustomBotToken(e.target.value)}
                  placeholder="Optional Discord Bot Token (server never exposes stored secrets)"
                />
              )}
            </div>
          </Card>

          <Card className="border-[#242C4A] bg-[#15182B] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#F8FAFC]">
                Discord Participants &amp; Guesses ({parsedParticipants.length})
              </h2>
              <div className="flex items-center gap-2">
                <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#242C4A] bg-[#101426] px-2.5 text-[11px] font-medium text-[#22D3EE] hover:border-[#22D3EE]">
                  <Upload className="h-3 w-3" />
                  CSV
                  <input
                    type="file"
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={handleCsvUpload}
                  />
                </label>
                {parsedParticipants.length > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      triggerCsvDownload(
                        `discord-participants-${Date.now()}.csv`,
                        ["Username", "EntryOrGuess"],
                        parsedParticipants.map((p) => [p.username, p.commentText])
                      )
                    }
                  >
                    <Download className="h-3 w-3" />
                    Export
                  </Button>
                )}
              </div>
            </div>

            {/* Quick Live Add Guess / Entry */}
            <form onSubmit={handleAddQuickEntry} className="mt-3 flex gap-2">
              <Input
                value={quickUser}
                onChange={(e) => setQuickUser(e.target.value)}
                placeholder="@DiscordUser"
              />
              <Input
                value={quickEntry}
                onChange={(e) => setQuickEntry(e.target.value)}
                placeholder={activeMode === "guess_number" ? "42" : "Message / #tag"}
                className="w-32"
              />
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="h-4 w-4" />
              </Button>
            </form>

            <Textarea
              rows={9}
              value={rawBoardText}
              onChange={(e) => setRawBoardText(e.target.value)}
              placeholder="@UserOne: 42&#10;@UserTwo: 78"
              className="mt-3 font-mono text-xs"
            />

            <div className="mt-3 flex items-center justify-between gap-2">
              <ToggleSwitch
                id="dc-dedupe"
                label="Unique Discord user only"
                checked={deduplicateUsers}
                onChange={setDeduplicateUsers}
              />
              <button
                type="button"
                onClick={() => setRawBoardText("")}
                className="inline-flex items-center gap-1 text-xs text-[#A5AEC8] hover:text-[#EF4444]"
              >
                <RotateCcw className="h-3 w-3" />
                Clear
              </button>
            </div>
          </Card>
        </div>
      </div>

      {/* Live Participants Preview Table */}
      <Card className="border-[#242C4A] bg-[#15182B] p-6">
        <h2 className="font-display text-base font-bold text-[#F8FAFC]">
          Loaded Discord Lobby ({parsedParticipants.length})
        </h2>
        {parsedParticipants.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={<DiscordIcon className="h-5 w-5" />}
              title="No Discord entries yet"
              description="Fetch from a Discord channel via Bot API, upload CSV, or paste `@username: guess` lines above."
            />
          </div>
        ) : (
          <div className="mt-4 max-h-72 overflow-y-auto rounded-xl border border-[#242C4A]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-[#242C4A] bg-[#101426] text-[#A5AEC8] uppercase">
                <tr>
                  <th className="px-4 py-2.5">Member</th>
                  <th className="px-4 py-2.5">Guess / Message</th>
                  <th className="px-4 py-2.5 text-right">Parsed Number</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#242C4A] bg-[#090B16]">
                {parsedParticipants.map((p) => {
                  const num = extractNumberFromText(p.commentText);
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-semibold text-[#F8FAFC]">
                        {p.username}
                      </td>
                      <td className="px-4 py-2.5 text-[#A5AEC8]">{p.commentText}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[#22D3EE]">
                        {num !== null ? num : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <GiveawayFlowModal
        open={flowOpen}
        onClose={() => setFlowOpen(false)}
        platform="discord"
        giveawayTitle={giveawayTitle}
        prizeTitle={prizeTitle}
        hostUsername="@DiscordHost"
        comments={activeMode === "trivia_drop" ? triviaMatches : parsedParticipants}
        dataSource={customBotToken || botConfigured ? "official_api" : "manual_entry"}
        initialWinnerCount={winnerCount}
        initialKeyword={activeMode === "trivia_drop" ? triviaAnswer : requiredKeyword}
        initialDeduplicate={deduplicateUsers}
        onDrawCompleted={(d) => setDrawResult(d)}
      />

      <div className="mt-6">
        <DiscordConnectPanel returnTo="/giveaways/discord" />
      </div>
    </AppShell>
  );
}
