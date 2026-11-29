"use client";

import React from "react";
import { ListOrdered, Loader2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card, Input } from "@/components/ui/primitives";

export default function NumberGeneratorPage() {
  const [min, setMin] = React.useState(1);
  const [max, setMax] = React.useState(100);
  const [count, setCount] = React.useState(3);
  const [loading, setLoading] = React.useState(false);
  const [results, setResults] = React.useState<number[]>([]);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/random-tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "number", min, max, count }),
      });
      const data = await res.json();
      setResults(data.results || []);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      title="Cryptographic Number Generator"
      subtitle="Generate unbiased tournament seeds or raffle ticket numbers"
    >
      <Card className="max-w-2xl space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="num-min" className="mb-1 block text-xs text-[#929292]">
              Minimum
            </label>
            <Input
              id="num-min"
              type="number"
              value={min}
              onChange={(e) => setMin(Number(e.target.value))}
            />
          </div>
          <div>
            <label htmlFor="num-max" className="mb-1 block text-xs text-[#929292]">
              Maximum
            </label>
            <Input
              id="num-max"
              type="number"
              value={max}
              onChange={(e) => setMax(Number(e.target.value))}
            />
          </div>
          <div>
            <label htmlFor="num-cnt" className="mb-1 block text-xs text-[#929292]">
              Quantity
            </label>
            <Input
              id="num-cnt"
              type="number"
              min={1}
              max={25}
              value={count}
              onChange={(e) => setCount(Number(e.target.value || 1))}
            />
          </div>
        </div>

        <Button onClick={handleGenerate} disabled={loading}>
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ListOrdered className="h-4 w-4" />
          )}
          Generate Numbers
        </Button>

        {results.length > 0 && (
          <div className="flex flex-wrap gap-3 border-t border-[#303030] pt-5">
            {results.map((num, idx) => (
              <span
                key={`${num}-${idx}`}
                className="font-display flex h-16 min-w-16 items-center justify-center rounded-xl border border-[#D4AF72]/50 bg-[#101010] px-4 text-2xl font-semibold text-[#D4AF72]"
              >
                {num}
              </span>
            ))}
          </div>
        )}
      </Card>
    </AppShell>
  );
}
