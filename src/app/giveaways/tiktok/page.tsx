"use client";

import React from "react";
import { Sparkles, Upload } from "lucide-react";
import { TikTokIcon } from "@/components/ui/brand-icons";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  Card,
  Input,
  Textarea,
  ToggleSwitch,
} from "@/components/ui/primitives";
import { WinnerCertificateCard } from "@/components/giveaways/WinnerCertificateCard";
import { GiveawayLaunchProfileBar } from "@/components/giveaways/GiveawayLaunchProfileBar";
import { GiveawayFlowModal } from "@/components/giveaways/GiveawayFlowModal";
import { useToast } from "@/components/ui/toast";
import type { GiveawayComment, GiveawayDrawLog } from "@/lib/types";

export default function TikTokGiveawayPage() {
  const { toast } = useToast();
  const [title, setTitle] = React.useState("TikTok Creator Comment Giveaway");
  const [prize, setPrize] = React.useState("Creator Merch Bundle & Gaming Gear");
  const [videoUrl, setVideoUrl] = React.useState("");
  const [requiredKeyword, setRequiredKeyword] = React.useState("");
  const [rawEntries, setRawEntries] = React.useState(
    "@kai_plays, Entering for the bundle!\n@luna.brawls, Good luck everyone!\n@vex_esports, #LUCKYARENA\n@mira.gaming, Count me in!"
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
      const username = (u || `tiktok_user_${i + 1}`).trim();
      return {
        id: `tt-${i}`,
        username: username.startsWith("@") ? username : `@${username}`,
        commentText: rest.join(",").trim() || "Verified TikTok Comment Entry",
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
          description: `Imported ${file.name} into TikTok entry editor.`,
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
      const username = (u || `tiktok_user_${i + 1}`).trim();
      return {
        id: `tt-${i}`,
        username: username.startsWith("@") ? username : `@${username}`,
        commentText: rest.join(",").trim() || "Verified TikTok Comment Entry",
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
          sourceUrl: videoUrl || undefined,
          platform: "tiktok",
          participants,
          winnerCount,
          deduplicateUsers,
          requiredKeyword,
          excludePreviousWinners: true,
          dataSource: "csv_import",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Draw failed", description: data.error, type: "error" });
        return;
      }
      setResult(data.draw);
      toast({
        title: "TikTok giveaway winner revealed!",
        description: `${data.draw.winners.length} winner(s) drawn server-side.`,
        type: "success",
      });
    } finally {
      setDrawing(false);
    }
  };

  return (
    <AppShell
      title="TikTok Comment Picker"
      subtitle="Import TikTok comment exports or paste entries to pick verified winners"
    >
      <GiveawayLaunchProfileBar
        giveawayKey="gw-tt-live"
        giveawayTitle={title}
        prizeTitle={prize}
        platform="tiktok"
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-500/40 bg-cyan-500/15 text-cyan-300">
                <TikTokIcon className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold text-[#F5F5FF]">
                  TikTok Giveaway Setup
                </h2>
                <p className="text-xs text-[#A5A4C4]">
                  CSV / manual import with duplicate removal &amp; keyword filtering
                </p>
              </div>
            </div>
            <span className="rounded-md border border-[#302D55] bg-[#100F26] px-2.5 py-1 text-[11px] font-medium text-[#A5A4C4]">
              CSV / Manual Mode
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tt-title" className="mb-1 block text-xs text-[#A5A4C4]">
                Giveaway Title
              </label>
              <Input
                id="tt-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="tt-prize" className="mb-1 block text-xs text-[#A5A4C4]">
                Prize
              </label>
              <Input
                id="tt-prize"
                value={prize}
                onChange={(e) => setPrize(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tt-url" className="mb-1 block text-xs text-[#A5A4C4]">
                TikTok Video URL (Optional Reference)
              </label>
              <Input
                id="tt-url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://www.tiktok.com/@creator/video/..."
              />
            </div>
            <div>
              <label htmlFor="tt-kw" className="mb-1 block text-xs text-[#A5A4C4]">
                Required Hashtag / Keyword (Optional)
              </label>
              <Input
                id="tt-kw"
                value={requiredKeyword}
                onChange={(e) => setRequiredKeyword(e.target.value)}
                placeholder="#LUCKYARENA"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="tt-entries" className="text-xs text-[#A5A4C4]">
                Participant Comments (one per line: @username, comment)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#302D55] bg-[#171632] px-3 py-1.5 text-xs font-medium text-[#A78BFA] hover:border-[#6366F1]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Upload CSV
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
            <Textarea
              id="tt-entries"
              rows={8}
              value={rawEntries}
              onChange={(e) => setRawEntries(e.target.value)}
            />
          </div>
            <p className="text-[11px] text-[#A5A4C4]">
              Live TikTok comment sync activates once TikTok Creator/Research API scopes are connected. Until then, upload a CSV export or paste comments below.
            </p>
        </Card>

        <Card className="flex flex-col justify-between space-y-4 p-6">
          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[#F5F5FF]">
              Filter Rules
            </h2>
            <div>
              <label htmlFor="tt-winners" className="mb-1 block text-xs text-[#A5A4C4]">
                Number of Winners
              </label>
              <Input
                id="tt-winners"
                type="number"
                min={1}
                max={25}
                value={winnerCount}
                onChange={(e) => setWinnerCount(Number(e.target.value) || 1)}
              />
            </div>
            <ToggleSwitch
              id="tt-dedup"
              checked={deduplicateUsers}
              onChange={setDeduplicateUsers}
              label="Unique users only"
              description="One entry per TikTok handle"
            />
          </div>
          <div className="space-y-2">
            <Button
              onClick={() => setFlowOpen(true)}
              disabled={parsedParticipants.length === 0}
              size="lg"
              className="w-full"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Launch Giveaway Popup &amp; Plot IDs
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDraw}
              disabled={drawing}
              className="w-full"
            >
              {drawing ? "Picking Winner..." : "Quick Draw Without Popup"}
            </Button>
          </div>
        </Card>
      </div>

      {result && <WinnerCertificateCard draw={result} triggerConfetti backHref="/giveaways/tiktok" />}

      <GiveawayFlowModal
        open={flowOpen}
        onClose={() => setFlowOpen(false)}
        platform="tiktok"
        giveawayTitle={title}
        prizeTitle={prize}
        sourceUrl={videoUrl}
        hostUsername="@TikTokCreator"
        comments={parsedParticipants}
        dataSource="csv_import"
        initialWinnerCount={winnerCount}
        initialKeyword={requiredKeyword}
        initialDeduplicate={deduplicateUsers}
        onDrawCompleted={(d) => setResult(d)}
      />
    </AppShell>
  );
}
