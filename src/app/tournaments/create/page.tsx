"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Trophy } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  Card,
  Input,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { DEFAULT_GAMES } from "@/lib/games";
import type { GameConfig } from "@/lib/types";

function CreateTournamentInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [submitting, setSubmitting] = React.useState(false);
  const [games, setGames] = React.useState<GameConfig[]>(DEFAULT_GAMES);

  const initialGameParam = searchParams.get("game") || "";
  const matchedInitial =
    DEFAULT_GAMES.find((g) => g.slug === initialGameParam)?.name || "Brawl Stars";

  const [title, setTitle] = React.useState("");
  const [gameSelect, setGameSelect] = React.useState(matchedInitial);
  const [customGame, setCustomGame] = React.useState("");
  const [format, setFormat] = React.useState("squad");
  const [bracketType, setBracketType] = React.useState("single_elimination");

  React.useEffect(() => {
    fetch("/api/assets")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.games)) {
          setGames(d.games);
          if (initialGameParam) {
            const m = (d.games as GameConfig[]).find(
              (g) => g.slug === initialGameParam
            );
            if (m) setGameSelect(m.name);
          }
        }
      })
      .catch(() => {});
  }, [initialGameParam]);
  const [visibility, setVisibility] = React.useState("public");
  const [maxParticipants, setMaxParticipants] = React.useState(16);
  const [prizeInfo, setPrizeInfo] = React.useState(
    "Sponsor-Funded Peripherals & Trophy Crest"
  );
  const [description, setDescription] = React.useState("");
  const [rulesText, setRulesText] = React.useState(
    "Check-in 15 minutes before start. Screenshot proof required for score verification."
  );
  const [seedList, setSeedList] = React.useState(
    "Sovereign Four\nValkyrie Protocol\nApex Monarchs\nDusk Syndicate"
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const gameName =
      gameSelect === "custom" ? customGame.trim() || "Custom Arena" : gameSelect;
    const initialParticipants = seedList
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const res = await fetch("/api/tournaments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          gameName,
          format,
          bracketType,
          visibility,
          maxParticipants,
          prizeInfo,
          description,
          rulesText,
          initialParticipants,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Creation failed", description: data.error, type: "error" });
        return;
      }
      toast({
        title: "Tournament created",
        description: `${data.tournament.title} is live.`,
        type: "success",
      });
      router.push(`/tournaments/${data.tournament.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Create Tournament"
      subtitle="Launch a Solo, Duo, Squad, or 5v5 tournament with automatic bracket generation"
    >
      <Card className="max-w-3xl p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="t-title" className="mb-1.5 block text-xs text-[#A5A4C4]">
              Tournament Name
            </label>
            <Input
              id="t-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Obsidian BGMI Weekend Cup"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="t-game" className="mb-1.5 block text-xs text-[#A5A4C4]">
                Game Selection
              </label>
              <Select
                id="t-game"
                value={gameSelect}
                onChange={(e) => setGameSelect(e.target.value)}
              >
                {games
                  .filter((g) => g.slug !== "clash-of-clans" && g.slug !== "other-games")
                  .map((g) => (
                    <option key={g.slug} value={g.name}>
                      {g.name}
                    </option>
                  ))}
                <option value="custom">Other / Custom Game</option>
              </Select>
            </div>

            <div>
              <label htmlFor="t-fmt" className="mb-1.5 block text-xs text-[#A5A4C4]">
                Format
              </label>
              <Select
                id="t-fmt"
                value={format}
                onChange={(e) => setFormat(e.target.value)}
              >
                <option value="1v1">1v1 Duel</option>
                <option value="solo">Solo</option>
                <option value="duo">Duo</option>
                <option value="squad">Squad / Team</option>
                <option value="5v5">5v5 Team</option>
              </Select>
            </div>

            <div>
              <label htmlFor="t-brk" className="mb-1.5 block text-xs text-[#A5A4C4]">
                Bracket Structure
              </label>
              <Select
                id="t-brk"
                value={bracketType}
                onChange={(e) => setBracketType(e.target.value)}
              >
                <option value="single_elimination">Single Elimination</option>
                <option value="double_elimination">Double Elimination</option>
                <option value="round_robin">Round Robin</option>
                <option value="league">League Table</option>
              </Select>
            </div>
          </div>

          {gameSelect === "custom" && (
            <div>
              <label htmlFor="t-custom" className="mb-1.5 block text-xs text-[#A5A4C4]">
                Custom Game Title
              </label>
              <Input
                id="t-custom"
                value={customGame}
                onChange={(e) => setCustomGame(e.target.value)}
                placeholder="e.g. Rocket League or Brawl Stars"
                required
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="t-max" className="mb-1.5 block text-xs text-[#A5A4C4]">
                Max Participants
              </label>
              <Input
                id="t-max"
                type="number"
                min={2}
                max={256}
                value={maxParticipants}
                onChange={(e) => setMaxParticipants(Number(e.target.value))}
              />
            </div>
            <div>
              <label htmlFor="t-vis" className="mb-1.5 block text-xs text-[#A5A4C4]">
                Visibility
              </label>
              <Select
                id="t-vis"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
              >
                <option value="public">Public Tournament</option>
                <option value="private">Private (Invite Only)</option>
              </Select>
            </div>
            <div>
              <label htmlFor="t-prize" className="mb-1.5 block text-xs text-[#A5A4C4]">
                Prize Information
              </label>
              <Input
                id="t-prize"
                value={prizeInfo}
                onChange={(e) => setPrizeInfo(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="t-desc" className="mb-1.5 block text-xs text-[#A5A4C4]">
              Description
            </label>
            <Textarea
              id="t-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Overview, map pool, and schedule..."
            />
          </div>

          <div>
            <label htmlFor="t-rules" className="mb-1.5 block text-xs text-[#A5A4C4]">
              Rules &amp; Requirements
            </label>
            <Textarea
              id="t-rules"
              rows={2}
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="t-seeds" className="mb-1.5 block text-xs text-[#A5A4C4]">
              Optional Initial Seeded Teams/Players (one per line to auto-generate brackets)
            </label>
            <Textarea
              id="t-seeds"
              rows={4}
              value={seedList}
              onChange={(e) => setSeedList(e.target.value)}
            />
          </div>

          <Button type="submit" disabled={submitting} size="lg">
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trophy className="h-4 w-4" />
            )}
            Create Tournament &amp; Generate Brackets
          </Button>
        </form>
      </Card>
    </AppShell>
  );
}

export default function CreateTournamentPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="Create Tournament">
          <Skeleton className="h-96 w-full" />
        </AppShell>
      }
    >
      <CreateTournamentInner />
    </Suspense>
  );
}
