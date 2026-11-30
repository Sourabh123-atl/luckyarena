"use client";

import React from "react";
import { Loader2, Sparkles, Upload } from "lucide-react";
import { FacebookIcon } from "@/components/ui/brand-icons";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  ConfigNoticeBanner,
  Input,
  Textarea,
} from "@/components/ui/primitives";
import { WinnerCertificateCard } from "@/components/giveaways/WinnerCertificateCard";
import { useToast } from "@/components/ui/toast";
import type { GiveawayComment, GiveawayDrawLog } from "@/lib/types";

export default function FacebookGiveawayPage() {
  const { toast } = useToast();
  const [title, setTitle] = React.useState("Facebook Page Giveaway");
  const [prize, setPrize] = React.useState("Sponsored Gaming Peripheral Pack");
  const [postUrl, setPostUrl] = React.useState("");
  const [requiredKeyword, setRequiredKeyword] = React.useState("");
  const [rawEntries, setRawEntries] = React.useState(
    "Aarav Patel, Count me in for the giveaway!\nRohan Sharma, Ready for Saturday finals!\nElena Vance, Awesome community event!\nMarcus Thorne, Good luck everyone!"
  );
  const [winnerCount, setWinnerCount] = React.useState(1);
  const [deduplicateUsers, setDeduplicateUsers] = React.useState(true);
  const [drawing, setDrawing] = React.useState(false);
  const [result, setResult] = React.useState<GiveawayDrawLog | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRawEntries(reader.result);
        toast({
          title: "CSV loaded",
          description: `Imported ${file.name} into Facebook entry editor.`,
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
      const username = (u || `fb_user_${i + 1}`).trim();
      return {
        id: `fb-${i}`,
        username,
        commentText: rest.join(",").trim() || "Verified Facebook Entry",
        commentedAt: new Date().toISOString(),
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
          sourceUrl: postUrl || undefined,
          platform: "facebook",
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
        title: "Facebook giveaway winner revealed!",
        description: `${data.draw.winners.length} winner(s) drawn server-side.`,
        type: "success",
      });
    } finally {
      setDrawing(false);
    }
  };

  return (
    <AppShell
      title="Facebook Page Comment Picker"
      subtitle="Official Meta Pages permission workflow with instant CSV & manual entry support"
    >
      <ConfigNoticeBanner
        title="Facebook Pages Graph API Requires Approved App Review"
        message="Where officially supported, Meta Graph API only allows fetching comments from Pages you administer with pages_read_engagement permission. For immediate draws without scraping, upload your Page comment export CSV or paste entries below."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-6 lg:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-500/40 bg-blue-500/15 text-blue-400">
              <FacebookIcon className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-[#F5F5FF]">
                Facebook Page Giveaway Setup
              </h2>
              <p className="text-xs text-[#A5A4C4]">
                Unbiased server-side draw with cryptographic snapshot hashing
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="fb-title" className="mb-1 block text-xs text-[#A5A4C4]">
                Giveaway Title
              </label>
              <Input
                id="fb-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="fb-prize" className="mb-1 block text-xs text-[#A5A4C4]">
                Prize
              </label>
              <Input
                id="fb-prize"
                value={prize}
                onChange={(e) => setPrize(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="fb-url" className="mb-1 block text-xs text-[#A5A4C4]">
                Facebook Post URL (Optional Reference)
              </label>
              <Input
                id="fb-url"
                value={postUrl}
                onChange={(e) => setPostUrl(e.target.value)}
                placeholder="https://www.facebook.com/page/posts/..."
              />
            </div>
            <div>
              <label htmlFor="fb-kw" className="mb-1 block text-xs text-[#A5A4C4]">
                Required Keyword (Optional)
              </label>
              <Input
                id="fb-kw"
                value={requiredKeyword}
                onChange={(e) => setRequiredKeyword(e.target.value)}
                placeholder="Filter comment text..."
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="fb-entries" className="text-xs text-[#A5A4C4]">
                Participant Entries (one per line: Name, comment)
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
              id="fb-entries"
              rows={8}
              value={rawEntries}
              onChange={(e) => setRawEntries(e.target.value)}
            />
          </div>
        </Card>

        <Card className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#F5F5FF]">
              Draw Settings
            </h2>
            <Badge variant="primary">crypto.randomInt</Badge>
          </div>
          <div>
            <label htmlFor="fb-winners" className="mb-1 block text-xs text-[#A5A4C4]">
              Number of Winners
            </label>
            <Input
              id="fb-winners"
              type="number"
              min={1}
              max={25}
              value={winnerCount}
              onChange={(e) => setWinnerCount(Number(e.target.value) || 1)}
            />
          </div>
          <label className="flex items-center gap-2.5 text-xs text-[#F5F5FF]">
            <input
              type="checkbox"
              checked={deduplicateUsers}
              onChange={(e) => setDeduplicateUsers(e.target.checked)}
              className="accent-[#6366F1]"
            />
            Deduplicate repeated participants
          </label>
          <Button onClick={handleDraw} disabled={drawing} className="w-full">
            {drawing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Drawing Winner...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Draw Random Winner
              </>
            )}
          </Button>
        </Card>
      </div>

      {result && <WinnerCertificateCard draw={result} triggerConfetti backHref="/giveaways/facebook" />}
    </AppShell>
  );
}
