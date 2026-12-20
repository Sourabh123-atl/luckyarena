"use client";

import React from "react";
import { Download, Loader2, Sparkles, Trash2, Upload, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, Input, Textarea, ToggleSwitch } from "@/components/ui/primitives";
import { WinnerCertificateCard } from "@/components/giveaways/WinnerCertificateCard";
import { GiveawayLaunchProfileBar } from "@/components/giveaways/GiveawayLaunchProfileBar";
import { GiveawayFlowModal } from "@/components/giveaways/GiveawayFlowModal";
import { triggerCsvDownload } from "@/lib/csv";
import { parseInstagramBulkImport, parseTwoSectionColumns } from "@/lib/instagram-import";
import { useToast } from "@/components/ui/toast";
import type { GiveawayComment, GiveawayDrawLog } from "@/lib/types";

export default function ManualGiveawayPage() {
  const { toast } = useToast();
  const [title, setTitle] = React.useState("Discord & Stream Community Raffle");
  const [prize, setPrize] = React.useState("Collector Gaming Chair + Merch");
  const [entryMode, setEntryMode] = React.useState<"single" | "columns">("single");
  const [rawEntries, setRawEntries] = React.useState(
    "@KaelenStriker, Ready for finals!\n@ValkyrieTH17, Clan Obsidian Crown\n@NovaQueenCoC, Count me in\n@ThorneHydra, Good luck all\n@MehtaQueen, Present in stream!"
  );
  const [colUsernames, setColUsernames] = React.useState(
    "@KaelenStriker\n@ValkyrieTH17\n@NovaQueenCoC"
  );
  const [colComments, setColComments] = React.useState(
    "Ready for finals!\nClan Obsidian Crown\nCount me in"
  );
  const [winnerCount, setWinnerCount] = React.useState(1);
  const [deduplicateUsers, setDeduplicateUsers] = React.useState(true);
  const [drawing, setDrawing] = React.useState(false);
  const [flowOpen, setFlowOpen] = React.useState(false);
  const [result, setResult] = React.useState<GiveawayDrawLog | null>(null);

  const parsedParticipants: GiveawayComment[] = React.useMemo(() => {
    if (entryMode === "columns") {
      return parseTwoSectionColumns(colUsernames, colComments);
    }
    return parseInstagramBulkImport(rawEntries);
  }, [entryMode, rawEntries, colUsernames, colComments]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      const parsed = parseInstagramBulkImport(content);
      if (parsed.length === 0) {
        toast({
          title: "No participants found",
          description: "Upload a .csv or .txt file containing @usernames and optional comments.",
          type: "error",
        });
        return;
      }
      setEntryMode("single");
      setRawEntries(content);
      toast({
        title: `Loaded ${file.name}`,
        description: `Parsed ${parsed.length} participants cleanly (headers skipped automatically).`,
        type: "success",
      });
    } finally {
      e.target.value = "";
    }
  };

  const handleExportCsv = () => {
    const rows =
      parsedParticipants.length > 0
        ? parsedParticipants.map((p) => [p.username, p.commentText])
        : [["@sample_user", "Sample giveaway entry"]];
    triggerCsvDownload(`luckyarena-manual-entries-${Date.now()}.csv`, ["username", "comment"], rows);
    toast({
      title: "2-Column CSV exported",
      description: `Downloaded ${rows.length} row(s).`,
      type: "success",
    });
  };

  const handleDraw = async () => {
    if (parsedParticipants.length === 0) {
      toast({
        title: "Add participants first",
        description: "Paste at least one @username or upload a CSV file before drawing.",
        type: "error",
      });
      return;
    }

    setDrawing(true);
    try {
      const res = await fetch("/api/giveaways/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          giveawayTitle: title.trim() || "Manual & CSV Giveaway",
          prizeTitle: prize.trim() || "Giveaway Prize",
          platform: "manual",
          participants: parsedParticipants,
          winnerCount,
          deduplicateUsers,
          excludePreviousWinners: false,
          dataSource: "manual_entry",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Draw failed",
          description: data.error || "Unable to complete draw.",
          type: "error",
        });
        return;
      }
      setResult(data.draw);
      toast({
        title: "Draw completed",
        description: `${data.draw.winners.length} winner(s) drawn securely.`,
        type: "success",
      });
    } catch {
      toast({
        title: "Draw failed",
        description: "Network or server error while picking winner.",
        type: "error",
      });
    } finally {
      setDrawing(false);
    }
  };

  return (
    <AppShell
      title="Manual & CSV Giveaway"
      subtitle="Upload CSV exports, split Username/Comment columns, or paste any participant list for unbiased draws"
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

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#302D55] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setEntryMode("single")}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  entryMode === "single"
                    ? "border-[#8B5CF6] bg-[#8B5CF6]/20 text-[#F5F5FF]"
                    : "border-[#302D55] bg-[#171632] text-[#A5A4C4] hover:border-[#6366F1]"
                }`}
              >
                Paste List / CSV Upload
              </button>
              <button
                type="button"
                onClick={() => setEntryMode("columns")}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  entryMode === "columns"
                    ? "border-[#22D3EE] bg-[#22D3EE]/15 text-[#F5F5FF]"
                    : "border-[#302D55] bg-[#171632] text-[#A5A4C4] hover:border-[#22D3EE]"
                }`}
              >
                2-Section (Username | Comment)
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#302D55] bg-[#171632] px-3 py-1.5 text-xs font-medium text-[#A78BFA] hover:border-[#8B5CF6]">
                <Upload className="h-3.5 w-3.5" />
                Upload .CSV / .TXT
                <input
                  type="file"
                  accept=".csv,.txt,text/csv,text/plain"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
              <Button size="sm" variant="outline" onClick={handleExportCsv}>
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </Button>
            </div>
          </div>

          {entryMode === "single" ? (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="man-list" className="text-xs text-[#A5A4C4]">
                  Participants (`@username, comment` or copy-pasted comments — one per line)
                </label>
                <button
                  type="button"
                  onClick={() => setRawEntries("")}
                  className="inline-flex items-center gap-1 text-xs text-[#A5A4C4] hover:text-red-300"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </button>
              </div>
              <Textarea
                id="man-list"
                rows={8}
                value={rawEntries}
                onChange={(e) => setRawEntries(e.target.value)}
                placeholder={"@player_one, Ready to win!\n@player_two, Count me in"}
              />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="man-col-users" className="mb-1.5 block text-xs text-[#22D3EE]">
                  Section 1: Username (one per line)
                </label>
                <Textarea
                  id="man-col-users"
                  rows={8}
                  value={colUsernames}
                  onChange={(e) => setColUsernames(e.target.value)}
                  placeholder={"@user1\n@user2\n@user3"}
                />
              </div>
              <div>
                <label htmlFor="man-col-comments" className="mb-1.5 block text-xs text-[#EC4899]">
                  Section 2: Comment (matching line)
                </label>
                <Textarea
                  id="man-col-comments"
                  rows={8}
                  value={colComments}
                  onChange={(e) => setColComments(e.target.value)}
                  placeholder={"Entering giveaway!\nGood luck\n#luckyarena"}
                />
              </div>
            </div>
          )}
        </Card>

        <Card className="flex flex-col justify-between p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
                Draw Settings
              </h2>
              <Badge variant="primary">
                <Users className="h-3 w-3" />
                {parsedParticipants.length} Parsed
              </Badge>
            </div>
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
              disabled={drawing || parsedParticipants.length === 0}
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

      {result && (
        <WinnerCertificateCard
          draw={result}
          triggerConfetti
          backHref="/giveaways/manual"
        />
      )}

      {/* Parsed Entries Preview */}
      {parsedParticipants.length > 0 && (
        <Card className="p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#F5F5FF]">
              Ready Participants ({parsedParticipants.length})
            </h2>
            <span className="text-xs text-[#A5A4C4]">
              {deduplicateUsers ? "Duplicate usernames removed on draw" : "All rows included"}
            </span>
          </div>
          <div className="max-h-72 overflow-y-auto rounded-xl border border-[#302D55] bg-[#100F26]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-[#302D55] bg-[#171632] text-[#A5A4C4]">
                <tr>
                  <th className="px-4 py-2.5">#</th>
                  <th className="px-4 py-2.5">Username</th>
                  <th className="px-4 py-2.5">Comment / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#302D55]">
                {parsedParticipants.slice(0, 100).map((p, idx) => (
                  <tr key={p.id} className="hover:bg-[#171632]/70">
                    <td className="px-4 py-2 tabular-nums text-[#A5A4C4]">{idx + 1}</td>
                    <td className="px-4 py-2 font-medium text-[#22D3EE]">{p.username}</td>
                    <td className="px-4 py-2 text-[#F5F5FF]">{p.commentText}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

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
