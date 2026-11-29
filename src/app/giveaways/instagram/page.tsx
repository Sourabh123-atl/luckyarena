"use client";

import React from "react";
import {
  Link2,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import { InstagramIcon } from "@/components/ui/brand-icons";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  ConfigNoticeBanner,
  EmptyState,
  Input,
  Textarea,
} from "@/components/ui/primitives";
import { WinnerCertificateCard } from "@/components/giveaways/WinnerCertificateCard";
import { useToast } from "@/components/ui/toast";
import type { GiveawayComment, GiveawayDrawLog } from "@/lib/types";

interface IgMediaItem {
  id: string;
  caption?: string;
  comments_count?: number;
  permalink?: string;
}

const SAMPLE_IG_COMMENTS: GiveawayComment[] = [
  {
    id: "ig-1",
    username: "@mirage.esports",
    commentText: "Entering with @obsidian.crown! #ARENA",
    commentedAt: "2026-11-27T11:20:00.000Z",
  },
  {
    id: "ig-2",
    username: "@aria.valorant",
    commentText: "Need that collector headset #ARENA",
    commentedAt: "2026-11-27T11:25:00.000Z",
  },
  {
    id: "ig-3",
    username: "@aria.valorant",
    commentText: "Duplicate entry check test #ARENA",
    commentedAt: "2026-11-27T11:26:00.000Z",
  },
  {
    id: "ig-4",
    username: "@clash.rohan",
    commentText: "TH17 Legend League push! #ARENA",
    commentedAt: "2026-11-27T12:10:00.000Z",
  },
  {
    id: "ig-5",
    username: "@bgmi.sovereign",
    commentText: "Squad ready for Saturday finals #ARENA",
    commentedAt: "2026-11-27T12:40:00.000Z",
  },
];

export default function InstagramGiveawayPage() {
  const { toast } = useToast();
  const [metaConfigured, setMetaConfigured] = React.useState(false);
  const [igConnected, setIgConnected] = React.useState(false);
  const [igUsername, setIgUsername] = React.useState<string | null>(null);
  const [metaMessage, setMetaMessage] = React.useState("");
  const [oauthUrl, setOauthUrl] = React.useState<string | null>(null);
  const [mediaList, setMediaList] = React.useState<IgMediaItem[]>([]);
  const [selectedPostId, setSelectedPostId] = React.useState("");
  const [fetchingComments, setFetchingComments] = React.useState(false);

  const [giveawayTitle, setGiveawayTitle] = React.useState(
    "Instagram Creator Giveaway"
  );
  const [prizeTitle, setPrizeTitle] = React.useState(
    "Collector Headset + Signed Jersey"
  );
  const [comments, setComments] = React.useState<GiveawayComment[]>([]);
  const [dataSource, setDataSource] = React.useState<
    "official_api" | "csv_import" | "manual_entry" | "sample_dataset"
  >("csv_import");
  const [deduplicateUsers, setDeduplicateUsers] = React.useState(true);
  const [requiredKeyword, setRequiredKeyword] = React.useState("");
  const [winnerCount, setWinnerCount] = React.useState(1);
  const [csvInput, setCsvInput] = React.useState("");
  const [drawing, setDrawing] = React.useState(false);
  const [drawResult, setDrawResult] = React.useState<GiveawayDrawLog | null>(null);

  React.useEffect(() => {
    fetch("/api/giveaways/instagram/comments")
      .then((r) => r.json())
      .then((d) => {
        setMetaConfigured(Boolean(d.configured));
        setIgConnected(Boolean(d.connected));
        if (d.message) setMetaMessage(d.message);
        if (d.oauthUrl) setOauthUrl(d.oauthUrl);
        if (d.connected) {
          fetch("/api/giveaways/instagram/media")
            .then((mr) => mr.json())
            .then((md) => {
              if (md.igUsername) setIgUsername(md.igUsername);
              setMediaList(md.media || []);
              if (md.media?.[0]?.id) setSelectedPostId(md.media[0].id);
            });
        }
      })
      .catch(() => {});
  }, []);

  const eligibleComments = React.useMemo(() => {
    const kw = requiredKeyword.trim().toLowerCase();
    const seen = new Set<string>();
    return comments.filter((c) => {
      if (kw && !c.commentText.toLowerCase().includes(kw)) return false;
      const key = c.username.toLowerCase().replace(/^@/, "");
      if (deduplicateUsers) {
        if (seen.has(key)) return false;
        seen.add(key);
      }
      return true;
    });
  }, [comments, requiredKeyword, deduplicateUsers]);

  const handleFetchOfficialComments = async () => {
    if (!selectedPostId) return;
    setFetchingComments(true);
    try {
      const res = await fetch("/api/giveaways/instagram/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mediaId: selectedPostId }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        toast({
          title: "Instagram fetch failed",
          description: data.error || "Unable to fetch comments.",
          type: "error",
        });
        return;
      }
      setComments(data.comments || []);
      setDataSource("official_api");
      setDrawResult(null);
      toast({
        title: "Comments imported",
        description: `Loaded ${(data.comments || []).length} comments from Instagram Graph API.`,
        type: "success",
      });
    } finally {
      setFetchingComments(false);
    }
  };

  const handleDisconnect = async () => {
    await fetch("/api/giveaways/instagram/media", { method: "DELETE" });
    setIgConnected(false);
    setIgUsername(null);
    setMediaList([]);
    toast({ title: "Instagram disconnected", type: "info" });
  };

  const handleLoadSamplePost = () => {
    setComments(SAMPLE_IG_COMMENTS);
    setDataSource("sample_dataset");
    setDrawResult(null);
    toast({
      title: "Sample Instagram comments loaded",
      description: "5 sample entries loaded (marked as sample_dataset).",
      type: "info",
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvInput(reader.result);
        toast({
          title: "CSV loaded",
          description: `Loaded ${file.name}. Click Import Participants below.`,
          type: "success",
        });
      }
    };
    reader.readAsText(file);
  };

  const handleImportCsv = () => {
    const rows = csvInput
      .split(/\r?\n/)
      .map((r) => r.trim())
      .filter(Boolean);
    if (rows.length === 0) return;

    const imported: GiveawayComment[] = rows.map((line, i) => {
      const [user, ...rest] = line.split(",");
      const handle = (user || `ig_user_${i + 1}`).trim();
      return {
        id: `ig-csv-${i}-${Date.now()}`,
        username: handle.startsWith("@") ? handle : `@${handle}`,
        commentText: rest.join(",").trim() || "Verified CSV Entry",
        commentedAt: new Date().toISOString(),
      };
    });
    setComments(imported);
    setDataSource("csv_import");
    setDrawResult(null);
    toast({
      title: "CSV imported",
      description: `Loaded ${imported.length} Instagram participants.`,
      type: "success",
    });
  };

  const handleDraw = async () => {
    setDrawing(true);
    try {
      const res = await fetch("/api/giveaways/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          giveawayTitle,
          prizeTitle,
          platform: "instagram",
          sourceUrl: selectedPostId
            ? `https://instagram.com/p/${selectedPostId}`
            : undefined,
          participants: comments,
          winnerCount,
          deduplicateUsers,
          requiredKeyword,
          excludePreviousWinners: true,
          dataSource,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Draw failed",
          description: data.error || "Unable to pick winner.",
          type: "error",
        });
        return;
      }
      setDrawResult(data.draw);
      toast({
        title: "Instagram winner selected",
        description: `Drawn from ${data.eligibleCount} eligible accounts.`,
        type: "success",
      });
    } finally {
      setDrawing(false);
    }
  };

  return (
    <AppShell
      title="Instagram Comment Picker"
      subtitle="Official Meta OAuth for eligible Professional accounts with CSV file & manual import fallback"
    >
      <ConfigNoticeBanner
        title={
          igConnected
            ? `Connected Instagram Professional Account${igUsername ? ` (${igUsername})` : ""}`
            : metaConfigured
            ? "Official Meta OAuth Ready"
            : "Meta OAuth Credentials Not Configured — CSV & Manual Import Active"
        }
        message={
          metaMessage ||
          "LuckyArena never scrapes Instagram or asks for passwords. Connect an Instagram Creator/Business account linked to a Facebook Page via Meta OAuth, or upload/paste exported comments below."
        }
        tone={metaConfigured || igConnected ? "compliance" : "warning"}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F0E8]">
              <InstagramIcon className="h-5 w-5 text-[#D4AF72]" />
              1. Connect Account &amp; Select Post
            </h2>
            {igConnected ? (
              <Button size="sm" variant="outline" onClick={handleDisconnect}>
                Disconnect {igUsername || "Instagram"}
              </Button>
            ) : metaConfigured && oauthUrl ? (
              <a
                href={oauthUrl}
                className="inline-flex h-9 items-center gap-2 rounded-md bg-[#D4AF72] px-4 text-xs font-semibold text-[#101010] hover:bg-[#E5C68E]"
              >
                <Link2 className="h-3.5 w-3.5" />
                Connect via Meta OAuth
              </a>
            ) : (
              <Badge variant="warning">OAuth Unconfigured · CSV Ready</Badge>
            )}
          </div>

          {igConnected && mediaList.length > 0 && (
            <div className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {mediaList.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => setSelectedPostId(post.id)}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      selectedPostId === post.id
                        ? "border-[#D4AF72] bg-[#D4AF72]/10"
                        : "border-[#303030] bg-[#101010] hover:border-[#D4AF72]/40"
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#D4AF72]">
                      Post {post.id} · {post.comments_count ?? 0} comments
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-xs text-[#F5F0E8]">
                      {post.caption || "Instagram Media"}
                    </p>
                  </button>
                ))}
              </div>
              <Button
                onClick={handleFetchOfficialComments}
                disabled={fetchingComments || !selectedPostId}
              >
                {fetchingComments ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Fetch Official Post Comments
              </Button>
            </div>
          )}

          <div className="mt-5 space-y-2 border-t border-[#303030] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="ig-csv" className="text-xs font-medium text-[#929292]">
                CSV / Manual Participant Import (`@username, comment`)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#D4AF72] hover:underline">
                <Upload className="h-3.5 w-3.5" />
                Upload .CSV File
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>
            <Textarea
              id="ig-csv"
              rows={4}
              value={csvInput}
              onChange={(e) => setCsvInput(e.target.value)}
              placeholder="@creator_fan, Entering!&#10;@gamer_two, Love the tournament!"
            />
            <div className="flex flex-wrap gap-2.5">
              <Button variant="outline" size="sm" onClick={handleImportCsv}>
                <Upload className="h-3.5 w-3.5" />
                Import Participants
              </Button>
              <Button variant="ghost" size="sm" onClick={handleLoadSamplePost}>
                <Sparkles className="h-3.5 w-3.5" />
                Load Sample Comments
              </Button>
            </div>
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-6">
          <div className="space-y-4">
            <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F0E8]">
              <ShieldCheck className="h-5 w-5 text-[#D4AF72]" aria-hidden="true" />
              2. Filter &amp; Draw
            </h2>
            <div>
              <label htmlFor="ig-title" className="mb-1 block text-xs text-[#929292]">
                Campaign Name
              </label>
              <Input
                id="ig-title"
                value={giveawayTitle}
                onChange={(e) => setGiveawayTitle(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="ig-prize" className="mb-1 block text-xs text-[#929292]">
                Prize Title
              </label>
              <Input
                id="ig-prize"
                value={prizeTitle}
                onChange={(e) => setPrizeTitle(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="ig-kw" className="mb-1 block text-xs text-[#929292]">
                Required Keyword (Optional)
              </label>
              <Input
                id="ig-kw"
                value={requiredKeyword}
                onChange={(e) => setRequiredKeyword(e.target.value)}
                placeholder="Leave blank for all comments"
              />
            </div>
            <div>
              <label htmlFor="ig-cnt" className="mb-1 block text-xs text-[#929292]">
                Winner Count
              </label>
              <Input
                id="ig-cnt"
                type="number"
                min={1}
                max={20}
                value={winnerCount}
                onChange={(e) => setWinnerCount(Number(e.target.value || 1))}
              />
            </div>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#303030] bg-[#101010] px-3.5 py-2.5 text-xs">
              <span>Filter Duplicate Users</span>
              <input
                type="checkbox"
                checked={deduplicateUsers}
                onChange={(e) => setDeduplicateUsers(e.target.checked)}
                className="accent-[#D4AF72]"
              />
            </label>
          </div>

          <div className="mt-6 border-t border-[#303030] pt-4">
            <p className="mb-3 flex justify-between text-xs">
              <span className="text-[#929292]">Eligible Entries</span>
              <span className="font-semibold text-[#D4AF72]">
                {eligibleComments.length}
              </span>
            </p>
            <Button
              onClick={handleDraw}
              disabled={drawing || eligibleComments.length === 0}
              size="lg"
              className="w-full"
            >
              {drawing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Select Random Winner
            </Button>
          </div>
        </Card>
      </div>

      {drawResult && <WinnerCertificateCard draw={drawResult} triggerConfetti />}

      <Card className="p-6">
        <h2 className="font-display text-lg font-semibold text-[#F5F0E8]">
          Imported Instagram Comments ({eligibleComments.length})
        </h2>
        <div className="mt-4">
          {eligibleComments.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No Instagram Comments Loaded"
              description="Connect your Professional account via Meta OAuth, upload a CSV file, or paste participant handles above."
              action={
                <Button variant="outline" onClick={handleLoadSamplePost}>
                  Load Sample Comments
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[#303030]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#303030] bg-[#141414] text-xs text-[#929292] uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Account
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Comment
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Source
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#303030] bg-[#101010]">
                  {eligibleComments.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-medium text-[#F5F0E8]">
                        {c.username}
                      </td>
                      <td className="px-4 py-3 text-[#929292]">
                        {c.commentText}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Badge variant="neutral">{dataSource}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </AppShell>
  );
}
