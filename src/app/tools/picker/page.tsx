"use client";

import React from "react";
import { Dice5, Loader2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";

export default function RandomNamePickerPage() {
  const [text, setText] = React.useState(
    "Aarav\nRohan\nValkyrie\nThorne\nKaelen\nMehta\nNova\nZenith"
  );
  const [count, setCount] = React.useState(2);
  const [loading, setLoading] = React.useState(false);
  const [winners, setWinners] = React.useState<string[]>([]);

  const handlePick = async () => {
    const items = text
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    setLoading(true);
    try {
      const res = await fetch("/api/random-tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "names", items, count }),
      });
      const data = await res.json();
      setWinners((data.winners || []).map((w: { value: string }) => w.value));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      title="Random Name Picker"
      subtitle="Draw one or multiple names cleanly using Node crypto.randomInt"
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-4 p-6">
          <label htmlFor="name-list" className="block text-xs text-[#A5A4C4]">
            Names (one per line)
          </label>
          <Textarea
            id="name-list"
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex items-end gap-3">
            <div className="w-32">
              <label htmlFor="name-cnt" className="mb-1 block text-xs text-[#A5A4C4]">
                Winners
              </label>
              <Input
                id="name-cnt"
                type="number"
                min={1}
                max={20}
                value={count}
                onChange={(e) => setCount(Number(e.target.value || 1))}
              />
            </div>
            <Button onClick={handlePick} disabled={loading}>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Dice5 className="h-4 w-4" />
              )}
              Pick Names
            </Button>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
            Selected Result
          </h2>
          <div className="mt-4 space-y-3">
            {winners.length === 0 ? (
              <p className="text-sm text-[#A5A4C4]">
                Click Pick Names to run a cryptographic server-side selection.
              </p>
            ) : (
              winners.map((w, i) => (
                <div
                  key={`${w}-${i}`}
                  className="flex items-center justify-between rounded-lg border border-[#A78BFA]/40 bg-[#100F26] px-4 py-3"
                >
                  <span className="font-display text-xl font-semibold text-[#F5F5FF]">
                    {w}
                  </span>
                  <Badge>#{i + 1}</Badge>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
