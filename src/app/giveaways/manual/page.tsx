"use client";

import React from "react";
import { Loader2, Sparkles, Upload } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card, Input, Textarea, ToggleSwitch } from "@/components/ui/primitives";
import { WinnerCertificateCard } from "@/components/giveaways/WinnerCertificateCard";
import { GiveawayLaunchProfileBar } from "@/components/giveaways/GiveawayLaunchProfileBar";
import { GiveawayFlowModal } from "@/components/giveaways/GiveawayFlowModal";
import { useToast } from "@/components/ui/toast";
import type { GiveawayComment, GiveawayDrawLog } from "@/lib/types";

export default function ManualGiveawayPage() {
  const { toast } = useToast();
  const [title, setTitle] = React.useState("Discord & Stream Community Raffle");
  const [prize, setPrize] = React.useState("Collector Gaming Chair + Merch");
  const [rawEntries, setRawEntries] = React.useState(
    "@KaelenStriker, Ready for finals!\n@ValkyrieTH17, Clan Obsidian Crown\n@NovaQueenCoC, Count me in\n@ThorneHydra, Good luck all\n@MehtaQueen, Present in stream!"
  );
  const [winnerCount, setWinnerCount] = React.useState(1);
  const [deduplicateUsers, setDeduplicateUsers] = React.useState(true);
  const [drawing, setDrawing] = React.useState(false);
  const [flowOpen, setFlowOpen] = React.useState(false);
  const [result, setResult] = React.useState<GiveawayDrawLog | null>(null);

  const parsedParticipants: GiveawayComment[] = React.useMemo(() => {
    const lines = rawEntries
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    return lines.map((line, i) => {
      const [u, ...rest] = line.split(",");
      const username = (u || `entry_${i + 1}`).trim();
      return {
        id: `man-${i}`,
        username: username.startsWith("@") ? username : `@${username}`,
        commentText: rest.join(",").trim() || "Verified Manual Entry",
        commentedAt: "2026-12-01T12:00:00.000Z",
      };
    });
  }, [rawEntries]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRawEntries(reader.result);
        toast({
          title: "CSV loaded",
          description: `Loaded ${file.name} into participant editor.`,
          type: "success",
        });
      }
    };
    reader.readAsText(file);
  };

  const handleDraw = async () => {
    const lines = rawEntries
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const participants: GiveawayComment[] = lines.map((line, i) => {
      const [u, ...rest] = line.split(",");
      const username = (u || `entry_${i + 1}`).trim();
      return {
        id: `man-${i}`,
        username: username.startsWith("@") ? username : `@${username}`,
        commentText: rest.join(",").trim() || "Verified Manual Entry",
        commentedAt: "2026-12-01T12:00:00.000Z",
      };
    });

    setDrawing(true);
    try {
      const res = await fetch("/api/giveaways/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          giveawayTitle: title,
          prizeTitle: prize,
          platform: "manual",
          participants,
          winnerCount,
          deduplicateUsers,
          excludePreviousWinners: false,
          dataSource: "manual_entry",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Draw failed", description: data.error, type: "error" });
        return;
      }
      setResult(data.draw);
      toast({
        title: "Draw completed",
        description: `${data.draw.winners.length} winner(s) drawn securely.`,
        type: "success",
      });
    } finally {
      setDrawing(false);
    }
  };

  return (
    <AppShell
      title="Manual & CSV Giveaway"
      subtitle="Upload CSV exports or paste participant handles for cryptographically verified draws"
    >
      <GiveawayLaunchProfileBar
        giveawayKey="gw-man-live"
        giveawayTitle={title}
        prizeTitle={prize}
        platform="manual"
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-6 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="man-title" className="mb-1 block text-xs text-[#A5A4C4]">
                Giveaway Title
              </label>
              <Input
                id="man-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="man-prize" className="mb-1 block text-xs text-[#A5A4C4]">
                Prize
              </label>
              <Input
                id="man-prize"
                value={prize}
                onChange={(e) => setPrize(e.target.value)}
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="man-list" className="text-xs text-[#A5A4C4]">
                Participant List (`@username, optional note` — one per line)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#A78BFA] hover:underline">
                <Upload className="h-3.5 w-3.5" />
                Upload CSV
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>
            <Textarea
              id="man-list"
              rows={8}
              value={rawEntries}
              onChange={(e) => setRawEntries(e.target.value)}
            />
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-6">
          <div className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
              Draw Settings
            </h2>
            <div>
              <label htmlFor="man-cnt" className="mb-1 block text-xs text-[#A5A4C4]">
                Winner Count
              </label>
              <Input
                id="man-cnt"
                type="number"
                min={1}
                max={25}
                value={winnerCount}
                onChange={(e) => setWinnerCount(Number(e.target.value || 1))}
              />
            </div>
            <ToggleSwitch
              id="man-dedup"
              checked={deduplicateUsers}
              onChange={setDeduplicateUsers}
              label="Unique entries only"
              description="Count each participant once"
            />
          </div>
          <div className="mt-6 space-y-2">
            <Button
              onClick={() => setFlowOpen(true)}
              disabled={parsedParticipants.length === 0}
              size="lg"
              className="w-full"
            >
              <Sparkles className="h-4 w-4" />
              Launch Giveaway Popup &amp; Plot IDs
            </Button>
            <Button
              variant="outline"
              onClick={handleDraw}
              disabled={drawing}
              size="sm"
              className="w-full"
            >
              {drawing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                "Quick Draw Without Popup"
              )}
            </Button>
          </div>
        </Card>
      </div>

      {result && <WinnerCertificateCard draw={result} triggerConfetti />}

      <GiveawayFlowModal
        open={flowOpen}
        onClose={() => setFlowOpen(false)}
        platform="manual"
        giveawayTitle={title}
        prizeTitle={prize}
        hostUsername="@LuckyArenaHost"
        comments={parsedParticipants}
        dataSource="manual_entry"
        initialWinnerCount={winnerCount}
        initialDeduplicate={deduplicateUsers}
        onDrawCompleted={(d) => setResult(d)}
      />
    </AppShell>
  );
}
