"use client";

import React from "react";
import confetti from "canvas-confetti";
import { Disc3, RotateCw, Sparkles } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

const WHEEL_SHADES = [
  "#171632",
  "#26234A",
  "#312E6B",
  "#4338CA",
  "#5B21B6",
  "#1D1B3B",
];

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

      const sliceAngle = 360 / items.length;
      const targetCenterAngle = chosen.index * sliceAngle + sliceAngle / 2;
      const extraSpins = 360 * 6;
      const finalRotation =
        rotation - (rotation % 360) + extraSpins + (360 - targetCenterAngle);

      setRotation(finalRotation);

      setTimeout(() => {
        setSpinning(false);
        setWinner(chosen.value);
        confetti({
          particleCount: 55,
          spread: 60,
          colors: ["#A78BFA", "#F5F5FF"],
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

  const sliceAngle = items.length > 0 ? 360 / items.length : 360;

  return (
    <AppShell
      title="Lucky Wheel"
      subtitle="Interactive gaming prize wheel backed by server-side cryptographic random selection"
    >
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="flex min-w-0 flex-col items-center justify-center p-5 sm:p-8 lg:col-span-3">
          <div className="relative flex flex-col items-center">
            {/* Pointer */}
            <div
              aria-hidden="true"
              className="z-10 -mb-3 h-0 w-0 border-x-[12px] border-t-[20px] border-x-transparent border-t-[#A78BFA]"
            />
            <div
              className="relative h-64 w-64 rounded-full border-4 border-[#6366F1] shadow-[0_18px_45px_-12px_rgba(99,102,241,0.55)] min-[400px]:h-72 min-[400px]:w-72 sm:h-96 sm:w-96"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning
                  ? "transform 3.6s cubic-bezier(0.12, 0.85, 0.15, 1)"
                  : "none",
                background:
                  items.length > 0
                    ? `conic-gradient(${items
                        .map(
                          (_, idx) =>
                            `${WHEEL_SHADES[idx % WHEEL_SHADES.length]} ${
                              idx * sliceAngle
                            }deg ${(idx + 1) * sliceAngle}deg`
                        )
                        .join(", ")})`
                    : "#1D1B3B",
              }}
            >
              {items.map((label, idx) => {
                const angle = idx * sliceAngle + sliceAngle / 2;
                return (
                  <div
                    key={`${label}-${idx}`}
                    className="pointer-events-none absolute top-1/2 left-1/2 origin-left text-xs font-semibold text-[#F5F5FF]"
                    style={{
                      transform: `rotate(${angle - 90}deg) translateX(34px)`,
                      width: "40%",
                    }}
                  >
                    <span className="block truncate">{label}</span>
                  </div>
                );
              })}
              <div className="absolute top-1/2 left-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#A78BFA] bg-[#100F26] text-[#A78BFA]">
                <Disc3 className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
          </div>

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
