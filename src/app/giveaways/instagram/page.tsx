"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  Filter,
  Link2,
  Loader2,
  Search,
  Sparkles,
  Trophy,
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
import { extractInstagramShortcode } from "@/lib/utils";
import type { GiveawayComment, GiveawayDrawLog } from "@/lib/types";

interface IgMediaItem {
  id: string;
  caption?: string;
  comments_count?: number;
  permalink?: string;
  shortcode?: string;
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
  const [postUrl, setPostUrl] = React.useState("");
  const [metaConfigured, setMetaConfigured] = React.useState(false);
  const [igConnected, setIgConnected] = React.useState(false);
  const [igUsername, setIgUsername] = React.useState<string | null>(null);
  const [apiNotice, setApiNotice] = React.useState<string | null>(null);
  const [oauthUrl, setOauthUrl] = React.useState<string | null>(null);
  const [mediaList, setMediaList] = React.useState<IgMediaItem[]>([]);
  const [selectedMediaId, setSelectedMediaId] = React.useState("");
  const [fetching, setFetching] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);

  const [giveawayTitle, setGiveawayTitle] = React.useState(
    "Instagram Post Giveaway"
  );
  const [prizeTitle, setPrizeTitle] = React.useState(
    "Collector Headset + Signed Jersey"
  );
  const [comments, setComments] = React.useState<GiveawayComment[]>([]);
  const [dataSource, setDataSource] = React.useState<
    "official_api" | "csv_import" | "manual_entry" | "sample_dataset"
  >("official_api");

  // Filters
  const [deduplicateUsers, setDeduplicateUsers] = React.useState(true);
  const [requiredKeyword, setRequiredKeyword] = React.useState("");
  const [excludePreviousWinners, setExcludePreviousWinners] = React.useState(true);
  const [winnerCount, setWinnerCount] = React.useState(1);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [showPasteBox, setShowPasteBox] = React.useState(false);
  const [pasteInput, setPasteInput] = React.useState("");

  const [drawing, setDrawing] = React.useState(false);
  const [rollingName, setRollingName] = React.useState<string | null>(null);
  const [drawResult, setDrawResult] = React.useState<GiveawayDrawLog | null>(null);

  const parsedShortcode = extractInstagramShortcode(postUrl);

  React.useEffect(() => {
    fetch("/api/giveaways/instagram/comments")
      .then((r) => r.json())
      .then((d) => {
        setMetaConfigured(Boolean(d.configured));
        setIgConnected(Boolean(d.connected));
        if (d.oauthUrl) setOauthUrl(d.oauthUrl);
        if (d.connected) {
          fetch("/api/giveaways/instagram/media")
            .then((mr) => mr.json())
            .then((md) => {
              if (md.igUsername) setIgUsername(md.igUsername);
              setMediaList(md.media || []);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  const filteredComments = React.useMemo(() => {
    const kw = requiredKeyword.trim().toLowerCase();
    const seen = new Set<string>();
    const list: GiveawayComment[] = [];

    for (const c of comments) {
      if (kw && !c.commentText.toLowerCase().includes(kw)) continue;
      const key = c.username.toLowerCase().replace(/^@/, "");
      if (deduplicateUsers) {
        if (seen.has(key)) continue;
        seen.add(key);
      }
      if (
        searchQuery.trim() &&
        !c.username.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !c.commentText.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        continue;
      }
      list.push(c);
    }
    return list;
  }, [comments, requiredKeyword, deduplicateUsers, searchQuery]);

  const handleFetchByLink = async (appendCursor?: string, overrideMediaId?: string) => {
    const isMore = Boolean(appendCursor);
    if (isMore) setLoadingMore(true);
    else {
      setFetching(true);
      setNextCursor(null);
      setDrawResult(null);
      setApiNotice(null);
    }

    try {
      const res = await fetch("/api/giveaways/instagram/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: overrideMediaId ? undefined : postUrl,
          mediaId: overrideMediaId || selectedMediaId || undefined,
          maxPages: 3,
          after: appendCursor,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setApiNotice(data.error || "Unable to fetch Instagram comments.");
        toast({
          title: "Instagram fetch failed",
          description: data.error || "Unable to fetch comments.",
          type: "error",
        });
        return;
      }

      if (data.configured === false || data.needsOAuth) {
        setApiNotice(data.message);
        toast({
          title: data.needsOAuth
            ? "Connect Instagram Professional Account"
            : "Meta OAuth Not Configured",
          description: "Connect Meta OAuth or use Sample / Quick Paste below.",
          type: "info",
        });
        return;
      }

      const incoming = (data.comments || []) as GiveawayComment[];
      setComments((prev) => (isMore ? [...prev, ...incoming] : incoming));
      setNextCursor(data.nextCursor || null);
      if (data.mediaId) setSelectedMediaId(data.mediaId);
      if (data.postCaption && !isMore) {
        setGiveawayTitle(data.postCaption.slice(0, 64));
      }
      setDataSource("official_api");
      toast({
        title: isMore ? "More comments loaded" : "Live Instagram comments imported",
        description: `Loaded ${incoming.length} comments from post link.`,
        type: "success",
      });
    } finally {
      setFetching(false);
      setLoadingMore(false);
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

  const handleApplyPaste = () => {
    const rows = pasteInput
      .split(/\r?\n/)
      .map((r) => r.trim())
      .filter(Boolean);
    if (rows.length === 0) return;

    const imported: GiveawayComment[] = rows.map((line, i) => {
      const [user, ...rest] = line.split(",");
      const handle = (user || `ig_user_${i + 1}`).trim();
      return {
        id: `ig-man-${i}-${Date.now()}`,
        username: handle.startsWith("@") ? handle : `@${handle}`,
        commentText: rest.join(",").trim() || "Verified Giveaway Entry",
        commentedAt: new Date().toISOString(),
      };
    });
    setComments(imported);
    setDataSource("manual_entry");
    setShowPasteBox(false);
    setDrawResult(null);
    toast({
      title: "Entries loaded",
      description: `Loaded ${imported.length} Instagram entries.`,
      type: "success",
    });
  };

  const handleDraw = async () => {
    if (comments.length === 0) {
      toast({
        title: "No comments loaded",
        description: "Fetch comments from an Instagram post link first.",
        type: "error",
      });
      return;
    }

    setDrawing(true);
    setDrawResult(null);

    const poolNames =
      filteredComments.length > 0
        ? filteredComments.map((c) => c.username)
        : comments.map((c) => c.username);

    const rollInterval = setInterval(() => {
      const next = poolNames[Math.floor(Math.random() * poolNames.length)];
      setRollingName(next);
    }, 90);

    try {
      const [res] = await Promise.all([
        fetch("/api/giveaways/draw", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            giveawayTitle,
            prizeTitle,
            platform: "instagram",
            sourceUrl: postUrl.trim() || (selectedMediaId ? `https://instagram.com/p/${selectedMediaId}` : undefined),
            participants: comments,
            winnerCount,
            deduplicateUsers,
            requiredKeyword,
            excludePreviousWinners,
            dataSource,
          }),
        }),
        new Promise((resolve) => setTimeout(resolve, 1400)),
      ]);
      const data = await res.json();
      clearInterval(rollInterval);
      setRollingName(null);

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
    } catch {
      clearInterval(rollInterval);
      setRollingName(null);
      toast({
        title: "Draw failed",
        description: "Server error while selecting winner.",
        type: "error",
      });
    } finally {
      setDrawing(false);
    }
  };

  return (
    <AppShell
      title="Instagram Comment Picker"
      subtitle="Paste any Instagram Post or Reel link to import comments via official Meta OAuth and pick unbiased winners"
    >
      {apiNotice && (
        <ConfigNoticeBanner
          title={
            metaConfigured
              ? "Instagram OAuth Required for Live Post Links"
              : "Meta Graph API Credentials Not Configured"
          }
          message={apiNotice}
          tone={metaConfigured ? "compliance" : "warning"}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Step 1: Link-Based Input & Campaign Details */}
        <Card className="p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F5FF]">
              <InstagramIcon className="h-5 w-5 text-pink-400" />
              1. Instagram Post / Reel Link &amp; Details
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {parsedShortcode ? (
                <Badge variant="success">Shortcode: {parsedShortcode}</Badge>
              ) : postUrl.trim() ? (
                <Badge variant="danger">Invalid Instagram Link</Badge>
              ) : null}

              {igConnected ? (
                <Button size="sm" variant="outline" onClick={handleDisconnect}>
                  Connected {igUsername || "Instagram"} · Disconnect
                </Button>
              ) : metaConfigured && oauthUrl ? (
                <a
                  href={oauthUrl}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-pink-500 to-[#8B5CF6] px-3 text-xs font-semibold text-[#F5F5FF] hover:opacity-90"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Connect Instagram
                </a>
              ) : (
                <Badge variant="neutral">OAuth Pending Config</Badge>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="ig-url"
                className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
              >
                Instagram Post or Reel URL
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Input
                  id="ig-url"
                  value={postUrl}
                  onChange={(e) => {
                    setPostUrl(e.target.value);
                    setSelectedMediaId("");
                  }}
                  placeholder="https://www.instagram.com/p/C9xLucky123/ or /reel/..."
                />
                <Button
                  onClick={() => handleFetchByLink()}
                  disabled={fetching || (!parsedShortcode && !selectedMediaId)}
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
              <p className="mt-1.5 text-[11px] text-[#A5A4C4]">
                Works with Instagram Posts (<code>/p/</code>), Reels (<code>/reel/</code>),
                and linked Creator/Business accounts via official Meta Graph API (zero scraping).
              </p>
            </div>

            {igConnected && mediaList.length > 0 && (
              <div className="rounded-xl border border-[#302D55] bg-[#171632] p-3.5">
                <p className="mb-2 text-[11px] font-semibold text-[#A78BFA] uppercase">
                  Or pick directly from your connected account ({igUsername})
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {mediaList.slice(0, 4).map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => {
                        setSelectedMediaId(post.id);
                        if (post.permalink) setPostUrl(post.permalink);
                        void handleFetchByLink(undefined, post.id);
                      }}
                      className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        selectedMediaId === post.id
                          ? "border-pink-400 bg-pink-500/10"
                          : "border-[#302D55] bg-[#100F26] hover:border-[#8B5CF6]"
                      }`}
                    >
                      <span className="font-semibold text-[#F5F5FF] line-clamp-1">
                        {post.caption || `Post ${post.id}`}
                      </span>
                      <span className="text-[11px] text-[#A5A4C4]">
                        {post.comments_count ?? 0} comments
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="ig-title"
                  className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                >
                  Giveaway Campaign Title
                </label>
                <Input
                  id="ig-title"
                  value={giveawayTitle}
                  onChange={(e) => setGiveawayTitle(e.target.value)}
                />
              </div>
              <div>
                <label
                  htmlFor="ig-prize"
                  className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                >
                  Prize Description
                </label>
                <Input
                  id="ig-prize"
                  value={prizeTitle}
                  onChange={(e) => setPrizeTitle(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 border-t border-[#302D55] pt-4">
              <Button variant="outline" size="sm" onClick={handleLoadSamplePost}>
                <Sparkles className="h-3.5 w-3.5" />
                Load Sample Post Comments
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowPasteBox((v) => !v)}
              >
                {showPasteBox ? "Hide Manual Paste" : "Manual Paste Fallback"}
              </Button>
              <span className="ml-auto flex items-center gap-3 text-xs text-[#A5A4C4]">
                {nextCursor && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={loadingMore}
                    onClick={() => handleFetchByLink(nextCursor)}
                  >
                    {loadingMore ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    Load More Pages
                  </Button>
                )}
                <span>
                  Imported:{" "}
                  <strong className="tabular-nums text-[#F5F5FF]">
                    {comments.length}
                  </strong>{" "}
                  comments
                </span>
              </span>
            </div>

            {showPasteBox && (
              <div className="space-y-2 rounded-xl border border-[#302D55] bg-[#100F26] p-4">
                <label
                  htmlFor="ig-paste"
                  className="block text-xs font-medium text-[#A5A4C4]"
                >
                  Paste entries (`@username, comment` — one per line)
                </label>
                <Textarea
                  id="ig-paste"
                  rows={4}
                  value={pasteInput}
                  onChange={(e) => setPasteInput(e.target.value)}
                  placeholder="@creator_fan, Entering! #ARENA&#10;@gamer_two, Love the stream!"
                />
                <Button size="sm" onClick={handleApplyPaste}>
                  Apply Entries
                </Button>
              </div>
            )}
          </div>
        </Card>

        {/* Step 2: Filters & RNG Controls */}
        <Card className="flex flex-col justify-between p-6">
          <div className="space-y-4">
            <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F5FF]">
              <Filter className="h-5 w-5 text-[#A78BFA]" aria-hidden="true" />
              2. Filters &amp; RNG Rules
            </h2>
            <div>
              <label htmlFor="ig-kw" className="mb-1.5 block text-xs font-medium text-[#A5A4C4]">
                Required Keyword / Hashtag (Optional)
              </label>
              <Input
                id="ig-kw"
                value={requiredKeyword}
                onChange={(e) => setRequiredKeyword(e.target.value)}
                placeholder="Leave blank for all comments"
              />
            </div>
            <div>
              <label htmlFor="ig-cnt" className="mb-1.5 block text-xs font-medium text-[#A5A4C4]">
                Number of Winners
              </label>
              <Input
                id="ig-cnt"
                type="number"
                min={1}
                max={25}
                value={winnerCount}
                onChange={(e) => setWinnerCount(Number(e.target.value || 1))}
              />
            </div>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#302D55] bg-[#100F26] px-3.5 py-2.5 text-xs">
              <span>Remove Duplicate Users</span>
              <input
                type="checkbox"
                checked={deduplicateUsers}
                onChange={(e) => setDeduplicateUsers(e.target.checked)}
                className="accent-[#6366F1]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#302D55] bg-[#100F26] px-3.5 py-2.5 text-xs">
              <span>Exclude Previous Winners</span>
              <input
                type="checkbox"
                checked={excludePreviousWinners}
                onChange={(e) => setExcludePreviousWinners(e.target.checked)}
                className="accent-[#6366F1]"
              />
            </label>
          </div>

          <div className="mt-6 border-t border-[#302D55] pt-4">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="text-[#A5A4C4]">Eligible Pool</span>
              <span className="tabular-nums font-semibold text-[#A78BFA]">
                {filteredComments.length} / {comments.length}
              </span>
            </div>
            <Button
              onClick={handleDraw}
              disabled={drawing || filteredComments.length === 0}
              size="lg"
              className="w-full"
            >
              {drawing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Drawing Winner...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Pick Random Winner
                </>
              )}
            </Button>
          </div>
        </Card>
      </div>

      {/* Suspense Reveal */}
      {drawing && (
        <Card className="border-pink-500/60 bg-gradient-to-b from-[#1D1B3B] to-[#171632] p-10 text-center shadow-[0_20px_50px_-20px_rgba(236,72,153,0.45)]">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-pink-400/50 bg-pink-500/20 text-pink-300">
            <Trophy className="h-7 w-7 animate-pulse" aria-hidden="true" />
          </div>
          <p className="text-xs font-bold tracking-[0.22em] text-pink-300 uppercase">
            Cryptographic Instagram Draw
          </p>
          <motion.p
            key={rollingName}
            initial={{ opacity: 0.4, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-display mt-3 text-3xl font-bold text-[#F5F5FF] sm:text-5xl"
          >
            {rollingName || "Shuffling Pool..."}
          </motion.p>
        </Card>
      )}

      {drawResult && (
        <WinnerCertificateCard
          draw={drawResult}
          triggerConfetti
          backHref="/giveaways/instagram"
        />
      )}

      {/* Imported Comments Table */}
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
              Eligible Comment Pool ({filteredComments.length})
            </h2>
            <p className="text-xs text-[#A5A4C4]">
              Source: {dataSource.replace("_", " ")} · Deduplication{" "}
              {deduplicateUsers ? "enabled" : "off"}
            </p>
          </div>
          <div className="w-full sm:w-64">
            <Input
              aria-label="Filter loaded Instagram comments"
              placeholder="Search username or comment..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-4">
          {filteredComments.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No Instagram Comments Loaded Yet"
              description="Paste an Instagram Post or Reel URL above and click Fetch Comments, or load sample comments to test the draw."
              action={
                <Button variant="outline" onClick={handleLoadSamplePost}>
                  Load Sample Comments
                </Button>
              }
            />
          ) : (
            <div className="max-h-96 overflow-y-auto rounded-xl border border-[#302D55]">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 border-b border-[#302D55] bg-[#171632] text-xs text-[#A5A4C4] uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Account
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Comment
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#302D55] bg-[#100F26]">
                  {filteredComments.map((c) => (
                    <tr key={c.id} className="hover:bg-[#26234A]/50">
                      <td className="px-4 py-3 font-medium text-[#F5F5FF]">
                        {c.username}
                      </td>
                      <td className="px-4 py-3 text-[#A5A4C4]">
                        {c.commentText}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Badge variant="success">Eligible</Badge>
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
