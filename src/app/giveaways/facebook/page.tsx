"use client";

import React from "react";
import { Loader2, Search, Sparkles, Upload } from "lucide-react";
import { FacebookIcon } from "@/components/ui/brand-icons";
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

export default function FacebookGiveawayPage() {
  const { toast } = useToast();
  const [title, setTitle] = React.useState("Facebook Page Giveaway");
  const [prize, setPrize] = React.useState("Sponsored Gaming Peripheral Pack");
  const [postUrl, setPostUrl] = React.useState("");
  const [pageToken, setPageToken] = React.useState("");
  const [showTokenBox, setShowTokenBox] = React.useState(false);
  const [requiredKeyword, setRequiredKeyword] = React.useState("");
  const [rawEntries, setRawEntries] = React.useState(
    "Aarav Patel, Count me in for the giveaway!\nRohan Sharma, Ready for Saturday finals!\nElena Vance, Awesome community event!\nMarcus Thorne, Good luck everyone!"
  );
  const [winnerCount, setWinnerCount] = React.useState(1);
  const [deduplicateUsers, setDeduplicateUsers] = React.useState(true);
  const [fetching, setFetching] = React.useState(false);
  const [drawing, setDrawing] = React.useState(false);
  const [flowOpen, setFlowOpen] = React.useState(false);
  const [result, setResult] = React.useState<GiveawayDrawLog | null>(null);
  const [fetchedComments, setFetchedComments] = React.useState<
    GiveawayComment[] | null
  >(null);

  const parsedParticipants: GiveawayComment[] = React.useMemo(() => {
    if (fetchedComments && fetchedComments.length > 0) return fetchedComments;
    const lines = rawEntries
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    return lines.map((line, i) => {
      const [u, ...rest] = line.split(",");
      const username = (u || `fb_user_${i + 1}`).trim();
      return {
        id: `fb-${i}`,
        username,
        commentText: rest.join(",").trim() || "Verified Facebook Entry",
        commentedAt: "2026-12-01T12:00:00.000Z",
      };
    });
  }, [fetchedComments, rawEntries]);

  const handleFetchFacebookComments = async () => {
    if (!postUrl.trim()) return;
    setFetching(true);
    try {
      const collected: GiveawayComment[] = [];
      const seenIds = new Set<string>();
      let cursor: string | undefined;
      let rounds = 0;

      while (rounds < 6) {
        const res = await fetch("/api/giveaways/facebook/comments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: postUrl,
            accessToken: pageToken.trim() || undefined,
            maxPages: 15,
            after: cursor,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (collected.length > 0) break;
          toast({
            title: "Facebook fetch failed",
            description: data.error,
            type: "error",
          });
          return;
        }
        if (data.configured === false) {
          setShowTokenBox(true);
          toast({
            title: "Page Access Token needed",
            description: data.message,
            type: "info",
          });
          return;
        }
        for (const c of (data.comments || []) as GiveawayComment[]) {
          if (!c?.id || seenIds.has(c.id)) continue;
          seenIds.add(c.id);
          collected.push(c);
        }
        cursor = data.nextCursor || undefined;
        rounds += 1;
        if (!cursor) break;
      }

      setFetchedComments(collected);
      setRawEntries(
        collected.map((c) => `${c.username}, ${c.commentText}`).join("\n")
      );
      if (collected.length > 0) setFlowOpen(true);
      toast({
        title: "Facebook comments loaded",
        description: `Imported ${collected.length} comments via Meta Pages Graph API.`,
        type: "success",
      });
    } finally {
      setFetching(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setFetchedComments(null);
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
          participants: parsedParticipants,
          winnerCount,
          deduplicateUsers,
          requiredKeyword,
          excludePreviousWinners: true,
          dataSource: fetchedComments ? "official_api" : "csv_import",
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
      subtitle="Fetch via Meta Pages Graph API or import Page comment exports to run interactive giveaways"
    >
      <GiveawayLaunchProfileBar
        giveawayKey="gw-fb-live"
        giveawayTitle={title}
        prizeTitle={prize}
        platform="facebook"
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-500/40 bg-blue-500/15 text-blue-400">
                <FacebookIcon className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold text-[#F5F5FF]">
                  Facebook Page Giveaway Setup
                </h2>
                <p className="text-xs text-[#A5A4C4]">
                  Official Meta Pages Graph API + CSV &amp; interactive ID plotting
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowTokenBox((v) => !v)}
              className="rounded-md border border-[#302D55] bg-[#100F26] px-2.5 py-1 text-[11px] font-medium text-[#A78BFA] hover:border-[#6366F1]"
            >
              {showTokenBox ? "Hide Page Token" : "Use Page Access Token"}
            </button>
          </div>

          <div>
            <label htmlFor="fb-url" className="mb-1 block text-xs text-[#A5A4C4]">
              Facebook Page Post URL or Post ID
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="fb-url"
                value={postUrl}
                onChange={(e) => setPostUrl(e.target.value)}
                placeholder="https://www.facebook.com/page/posts/..."
              />
              <Button
                onClick={handleFetchFacebookComments}
                disabled={fetching || !postUrl.trim()}
                className="shrink-0"
              >
                {fetching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Fetch Comments
              </Button>
            </div>
          </div>

          {showTokenBox && (
            <div className="rounded-xl border border-[#302D55] bg-[#100F26] p-3.5">
              <label htmlFor="fb-tok" className="mb-1 block text-xs text-[#A5A4C4]">
                Meta Page Access Token (`pages_read_engagement`)
              </label>
              <Input
                id="fb-tok"
                type="password"
                value={pageToken}
                onChange={(e) => setPageToken(e.target.value)}
                placeholder="Paste Page Access Token (optional if META_PAGE_ACCESS_TOKEN is set)"
              />
            </div>
          )}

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

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="fb-entries" className="text-xs text-[#A5A4C4]">
                Participant Entries ({parsedParticipants.length} loaded — `Name, comment`)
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
              rows={7}
              value={rawEntries}
              onChange={(e) => {
                setFetchedComments(null);
                setRawEntries(e.target.value);
              }}
            />
          </div>
        </Card>

        <Card className="flex flex-col justify-between space-y-4 p-6">
          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[#F5F5FF]">
              Filter Rules
            </h2>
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
            <ToggleSwitch
              id="fb-dedup"
              checked={deduplicateUsers}
              onChange={setDeduplicateUsers}
              label="Unique users only"
              description="One entry per participant"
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
              {drawing ? "Drawing..." : "Quick Draw Without Popup"}
            </Button>
          </div>
        </Card>
      </div>

      {result && (
        <WinnerCertificateCard
          draw={result}
          triggerConfetti
          backHref="/giveaways/facebook"
        />
      )}

      <GiveawayFlowModal
        open={flowOpen}
        onClose={() => setFlowOpen(false)}
        platform="facebook"
        giveawayTitle={title}
        prizeTitle={prize}
        sourceUrl={postUrl}
        hostUsername="@FacebookPage"
        comments={parsedParticipants}
        dataSource={fetchedComments ? "official_api" : "csv_import"}
        initialWinnerCount={winnerCount}
        initialKeyword={requiredKeyword}
        initialDeduplicate={deduplicateUsers}
        onDrawCompleted={(d) => setResult(d)}
      />
    </AppShell>
  );
}
