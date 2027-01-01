"use client";

import React from "react";
import confetti from "canvas-confetti";
import {
  RotateCcw,
  RotateCw,
  Shuffle,
  Sparkles,
  Trophy,
  Undo2,
  UserMinus,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PrizeWheel, buildWheelDisplaySlices } from "@/components/tools/PrizeWheel";
import {
  Badge,
  Button,
  Card,
  Textarea,
  ToggleSwitch,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface EliminatedEntry {
  id: string;
  order: number;
  name: string;
}

export default function LuckyWheelPage() {
  const { toast } = useToast();
  const [rawNames, setRawNames] = React.useState(
    "Obsidian Crown\nImperial Valour\nSovereign Elixir\nValkyrieTH17\nThorneHydra\nMehtaQueen\nKaelenRoot\nNovaQueenCoC"
  );
  const [rotation, setRotation] = React.useState(0);
  const [spinning, setSpinning] = React.useState(false);
  const [winner, setWinner] = React.useState<string | null>(null);
  const [pendingWheelWinner, setPendingWheelWinner] = React.useState<string | null>(null);
  const [autoRemoveWinner, setAutoRemoveWinner] = React.useState(true);
  const [eliminated, setEliminated] = React.useState<EliminatedEntry[]>([]);
  const timersRef = React.useRef<Array<ReturnType<typeof setTimeout>>>([]);

  React.useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers) clearTimeout(t);
    };
  }, []);

  const items = React.useMemo(
    () =>
      rawNames
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean),
    [rawNames]
  );

  const handleShuffle = () => {
    if (items.length < 2 || spinning) return;
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setRawNames(copy.join("\n"));
    toast({ title: "Entries shuffled", type: "info" });
  };

  const handleRestoreOne = (entry: EliminatedEntry) => {
    if (spinning) return;
    setEliminated((prev) => prev.filter((item) => item.id !== entry.id));
    setRawNames((prev) => {
      const current = prev
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      return [...current, entry.name].join("\n");
    });
    toast({
      title: "Restored to wheel",
      description: `${entry.name} added back to remaining entries.`,
      type: "info",
    });
  };

  const handleRestoreAll = () => {
    if (eliminated.length === 0 || spinning) return;
    const restoredNames = eliminated.map((e) => e.name);
    setRawNames((prev) => {
      const current = prev
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      return [...restoredNames, ...current].join("\n");
    });
    setEliminated([]);
    setWinner(null);
    toast({
      title: "All winners restored",
      description: `${restoredNames.length} entries placed back onto the wheel.`,
      type: "success",
    });
  };

  const handleSpin = async () => {
    if (spinning) return;

    // If only 1 participant remains, crown them directly when spun
    if (items.length === 1) {
      const lastOne = items[0];
      setWinner(lastOne);
      confetti({
        particleCount: 80,
        spread: 75,
        colors: ["#6366F1", "#EC4899", "#F59E0B", "#10B981", "#06B6D4"],
      });
      if (autoRemoveWinner) {
        setRawNames("");
        setEliminated((prev) => [
          ...prev,
          { id: `elim-${Date.now()}`, order: prev.length + 1, name: lastOne },
        ]);
      }
      toast({
        title: "Final Participant Crowned",
        description: `${lastOne} was the final remaining entry on the wheel!`,
        type: "success",
      });
      return;
    }

    if (items.length < 2) {
      toast({
        title: "No entries remaining",
        description: "Restore eliminated winners or paste participants on the right.",
        type: "error",
      });
      return;
    }

    setSpinning(true);
    setWinner(null);
    setPendingWheelWinner(null);

    try {
      const snapshotItems = [...items];
      const res = await fetch("/api/random-tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "names", items: snapshotItems, count: 1 }),
      });
      const data = await res.json();
      const chosen = data.winners?.[0];
      if (!chosen) {
        setSpinning(false);
        return;
      }

      const displayItems = buildWheelDisplaySlices(snapshotItems, 130, [chosen.value]);
      const foundIdx = displayItems.findIndex(
        (v) => v.trim().toLowerCase() === chosen.value.trim().toLowerCase()
      );
      const displayIdx = foundIdx >= 0 ? foundIdx : Math.min(displayItems.length - 1, chosen.index);
      const sliceAngle = 360 / Math.max(1, displayItems.length);
      const targetCenterAngle = displayIdx * sliceAngle + sliceAngle / 2;
      const extraSpins = 360 * 6;
      const finalRotation =
        rotation - (rotation % 360) + extraSpins + (360 - targetCenterAngle);

      setPendingWheelWinner(chosen.value);
      setRotation(finalRotation);

      const spinEndTimer = setTimeout(() => {
        setWinner(chosen.value);
        confetti({
          particleCount: 70,
          spread: 70,
          colors: ["#6366F1", "#EC4899", "#F59E0B", "#10B981", "#06B6D4"],
        });

        if (autoRemoveWinner) {
          toast({
            title: `Winner #${eliminated.length + 1}: ${chosen.value}`,
            description: "Automatically removed from the wheel for the next spin.",
            type: "success",
          });

          // Brief pause so the eye sees the arrow resting on the winning slice before eliminating it
          const removeTimer = setTimeout(() => {
            setRawNames((prev) => {
              const latest = prev
                .split(/\r?\n/)
                .map((s) => s.trim())
                .filter(Boolean);
              const targetIdx =
                latest[chosen.index] === chosen.value
                  ? chosen.index
                  : latest.indexOf(chosen.value);
              if (targetIdx !== -1) {
                latest.splice(targetIdx, 1);
              }
              return latest.join("\n");
            });
            setEliminated((prev) => [
              ...prev,
              {
                id: `elim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                order: prev.length + 1,
                name: chosen.value,
              },
            ]);
            setSpinning(false);
          }, 700);
          timersRef.current.push(removeTimer);
        } else {
          setSpinning(false);
          toast({
            title: "Wheel Result",
            description: `Selected ${chosen.value} via crypto.randomInt.`,
            type: "success",
          });
        }
      }, 3600);
      timersRef.current.push(spinEndTimer);
    } catch {
      setSpinning(false);
    }
  };

  return (
    <AppShell
      title="Lucky Wheel"
      subtitle="Interactive gaming prize wheel backed by server-side cryptographic random selection"
    >
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="flex min-w-0 flex-col items-center justify-center p-5 sm:p-8 lg:col-span-3">
          <PrizeWheel
            items={items}
            maxSlices={130}
            rotation={rotation}
            spinning={spinning}
            transitionDurationSec={3.6}
            size="lg"
            guaranteedWinners={pendingWheelWinner ? [pendingWheelWinner] : undefined}
          />

          <div className="mt-8 w-full max-w-md text-center">
            {winner && (
              <div className="mb-4 rounded-2xl border border-[#6366F1]/50 bg-[#100F26] px-5 py-4">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Badge variant="success">
                    <Trophy className="h-3 w-3" />
                    Selected Winner
                  </Badge>
                  {autoRemoveWinner && (
                    <Badge variant="primary">
                      <UserMinus className="h-3 w-3" />
                      Auto-Removed from Wheel
                    </Badge>
                  )}
                </div>
                <p className="font-display mt-2 text-2xl font-bold text-[#F5F5FF] sm:text-3xl">
                  {winner}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button
                onClick={handleSpin}
                disabled={spinning || items.length === 0}
                size="lg"
              >
                <RotateCw
                  className={spinning ? "h-4 w-4 animate-spin" : "h-4 w-4"}
                />
                {spinning
                  ? "Spinning..."
                  : items.length === 1
                  ? `Finish (${items[0]})`
                  : eliminated.length > 0 && autoRemoveWinner
                  ? `Spin Next (${items.length} left)`
                  : "Spin the Wheel"}
              </Button>

              {eliminated.length > 0 && (
                <Button
                  variant="outline"
                  size="lg"
                  disabled={spinning}
                  onClick={handleRestoreAll}
                >
                  <RotateCcw className="h-4 w-4" />
                  Restore All ({eliminated.length})
                </Button>
              )}
            </div>
          </div>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
                  Wheel Entries ({items.length})
                </h2>
                <p className="mt-0.5 text-xs text-[#A5A4C4]">
                  One participant, clan, or prize per line.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={spinning || items.length < 2}
                onClick={handleShuffle}
              >
                <Shuffle className="h-3.5 w-3.5" />
                Shuffle
              </Button>
            </div>

            <div className="mt-4 rounded-xl border border-[#302D55] bg-[#100F26] p-3">
              <ToggleSwitch
                id="wheel-auto-remove"
                label="Auto-remove winner after spin"
                description="Removes picked name automatically so you never have to edit manually"
                checked={autoRemoveWinner}
                onChange={setAutoRemoveWinner}
              />
            </div>

            <Textarea
              aria-label="Wheel participants"
              rows={10}
              value={rawNames}
              disabled={spinning}
              onChange={(e) => setRawNames(e.target.value)}
              placeholder="Paste participant names (1 per line)..."
              className="mt-4"
            />
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#A5A4C4]">
              <Sparkles className="h-3.5 w-3.5 text-[#A78BFA]" />
              Winner index is computed server-side before wheel animation starts.
            </p>
          </Card>

          {eliminated.length > 0 && (
            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display flex items-center gap-2 text-sm font-semibold text-[#F5F5FF]">
                  <Trophy className="h-4 w-4 text-[#A78BFA]" />
                  Picked &amp; Removed ({eliminated.length})
                </h3>
                <button
                  type="button"
                  disabled={spinning}
                  onClick={handleRestoreAll}
                  className="text-xs font-medium text-[#A78BFA] hover:underline disabled:opacity-50"
                >
                  Restore All
                </button>
              </div>
              <div className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
                {eliminated.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#302D55] bg-[#100F26] px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/25 font-mono text-[10px] font-bold text-[#A78BFA]">
                        {entry.order}
                      </span>
                      <span className="truncate font-semibold text-[#F5F5FF]">
                        {entry.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={spinning}
                      onClick={() => handleRestoreOne(entry)}
                      title="Put back on wheel"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#302D55] bg-[#171632] px-2 py-1 text-[11px] text-[#A5A4C4] hover:border-[#6366F1] hover:text-[#F5F5FF] disabled:opacity-50"
                    >
                      <Undo2 className="h-3 w-3" />
                      Put Back
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}
