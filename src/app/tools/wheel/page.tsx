"use client";

import React from "react";
import confetti from "canvas-confetti";
import { RotateCw, Sparkles } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PrizeWheel, buildWheelDisplaySlices } from "@/components/tools/PrizeWheel";
import { Badge, Button, Card, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

export default function LuckyWheelPage() {
  const { toast } = useToast();
  const [rawNames, setRawNames] = React.useState(
    "Obsidian Crown\nImperial Valour\nSovereign Elixir\nValkyrieTH17\nThorneHydra\nMehtaQueen\nKaelenRoot\nNovaQueenCoC"
  );
  const [rotation, setRotation] = React.useState(0);
  const [spinning, setSpinning] = React.useState(false);
  const [winner, setWinner] = React.useState<string | null>(null);

  const items = React.useMemo(
    () =>
      rawNames
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean),
    [rawNames]
  );

  const handleSpin = async () => {
    if (items.length < 2) {
      toast({
        title: "Add at least 2 entries",
        description: "The Lucky Wheel requires at least two participants.",
        type: "error",
      });
      return;
    }

    setSpinning(true);
    setWinner(null);

    try {
      const res = await fetch("/api/random-tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "names", items, count: 1 }),
      });
      const data = await res.json();
      const chosen = data.winners?.[0];
      if (!chosen) return;

      const displayItems = buildWheelDisplaySlices(items, 40);
      const displayIdx =
        items.length <= 40
          ? chosen.index
          : Math.min(
              displayItems.length - 1,
              Math.floor((chosen.index * displayItems.length) / items.length)
            );
      const sliceAngle = 360 / Math.max(1, displayItems.length);
      const targetCenterAngle = displayIdx * sliceAngle + sliceAngle / 2;
      const extraSpins = 360 * 6;
      const finalRotation =
        rotation - (rotation % 360) + extraSpins + (360 - targetCenterAngle);

      setRotation(finalRotation);

      setTimeout(() => {
        setSpinning(false);
        setWinner(chosen.value);
        confetti({
          particleCount: 70,
          spread: 70,
          colors: ["#6366F1", "#EC4899", "#F59E0B", "#10B981", "#06B6D4"],
        });
        toast({
          title: "Wheel Result",
          description: `Selected ${chosen.value} via crypto.randomInt.`,
          type: "success",
        });
      }, 3600);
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
            rotation={rotation}
            spinning={spinning}
            transitionDurationSec={3.6}
            size="lg"
          />

          <div className="mt-8 text-center">
            {winner && (
              <div className="mb-4">
                <Badge>Selected Winner</Badge>
                <p className="font-display mt-2 text-3xl font-semibold text-[#A78BFA]">
                  {winner}
                </p>
              </div>
            )}
            <Button onClick={handleSpin} disabled={spinning} size="lg">
              <RotateCw className={spinning ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
              {spinning ? "Spinning..." : "Spin the Wheel"}
            </Button>
          </div>
        </Card>

        <Card className="p-6 lg:col-span-2">
          <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
            Wheel Entries ({items.length})
          </h2>
          <p className="mt-1 text-xs text-[#A5A4C4]">
            One participant, clan, or prize per line.
          </p>
          <Textarea
            aria-label="Wheel participants"
            rows={12}
            value={rawNames}
            onChange={(e) => setRawNames(e.target.value)}
            className="mt-4"
          />
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#A5A4C4]">
            <Sparkles className="h-3.5 w-3.5 text-[#A78BFA]" />
            Winner index is computed server-side before wheel animation starts.
          </p>
        </Card>
      </div>
    </AppShell>
  );
}
