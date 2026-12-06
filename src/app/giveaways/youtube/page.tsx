"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  Loader2,
  Search,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import { YoutubeIcon } from "@/components/ui/brand-icons";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  ConfigNoticeBanner,
  EmptyState,
  Input,
  Textarea,
  ToggleSwitch,
} from "@/components/ui/primitives";
import { WinnerCertificateCard } from "@/components/giveaways/WinnerCertificateCard";
import { GiveawayLaunchProfileBar } from "@/components/giveaways/GiveawayLaunchProfileBar";
import { GiveawayFlowModal } from "@/components/giveaways/GiveawayFlowModal";
import { useToast } from "@/components/ui/toast";
import { extractYouTubeVideoId } from "@/lib/utils";
import type { GiveawayComment, GiveawayDrawLog } from "@/lib/types";

const SAMPLE_YT_COMMENTS: GiveawayComment[] = [
  {
    id: "yt-s1",
    username: "@KaelenStriker",
    commentText: "Root Rider funnel breakdown was top tier! #LUCKYARENA",
    commentedAt: "2026-11-28T14:12:00.000Z",
    isSubscriber: true,
  },
  {
    id: "yt-s2",
    username: "@NovaQueenCoC",
    commentText: "Entering for the TH17 Gold Pass! #LUCKYARENA",
    commentedAt: "2026-11-28T14:25:00.000Z",
    isSubscriber: true,
  },
  {
    id: "yt-s3",
    username: "@NovaQueenCoC",
    commentText: "Second comment for algorithm boost #LUCKYARENA",
    commentedAt: "2026-11-28T14:27:00.000Z",
    isSubscriber: true,
  },
  {
    id: "yt-s4",
    username: "@ObsidianWarden",
    commentText: "Clan Obsidian Crown is ready for 5v5 wars! #LUCKYARENA",
    commentedAt: "2026-11-28T15:02:00.000Z",
    isSubscriber: true,
  },
  {
    id: "yt-s5",
    username: "@ArjunPlaysYT",
    commentText: "Great video as always brother!",
    commentedAt: "2026-11-28T15:35:00.000Z",
    isSubscriber: false,
  },
  {
    id: "yt-s6",
    username: "@ValorantMonarch",
    commentText: "Count me in for the giveaway! #LUCKYARENA",
    commentedAt: "2026-11-28T16:10:00.000Z",
    isSubscriber: true,
  },
  {
    id: "yt-s7",
    username: "@PixelForgeMC",
    commentText: "#LUCKYARENA good luck everyone in the arena!",
    commentedAt: "2026-11-28T16:40:00.000Z",
    isSubscriber: true,
  },
];

export default function YouTubeGiveawayPage() {
  const { toast } = useToast();
  const [videoUrl, setVideoUrl] = React.useState("");
  const [giveawayTitle, setGiveawayTitle] = React.useState(
    "YouTube Comment Giveaway"
  );
  const [prizeTitle, setPrizeTitle] = React.useState(
    "Grand Giveaway Prize"
  );
  const [fetching, setFetching] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [nextPageToken, setNextPageToken] = React.useState<string | null>(null);
  const [videoChannel, setVideoChannel] = React.useState<string | null>(null);
  const [hostChannelId, setHostChannelId] = React.useState<string | undefined>(undefined);
  const [videoThumbnail, setVideoThumbnail] = React.useState<string | undefined>(undefined);
  const [channelAvatarUrl, setChannelAvatarUrl] = React.useState<string | undefined>(undefined);
  const [flowOpen, setFlowOpen] = React.useState(false);
  const [drawing, setDrawing] = React.useState(false);
  const [rollingName, setRollingName] = React.useState<string | null>(null);
  const [apiUnconfiguredMsg, setApiUnconfiguredMsg] = React.useState<string | null>(null);

  const [comments, setComments] = React.useState<GiveawayComment[]>([]);
  const [dataSource, setDataSource] = React.useState<
    "official_api" | "csv_import" | "manual_entry" | "sample_dataset"
  >("official_api");

  // Filters (no restrictive default keyword so all fetched comments show immediately)
  const [deduplicateUsers, setDeduplicateUsers] = React.useState(true);
  const [requiredKeyword, setRequiredKeyword] = React.useState("");
  const [excludePreviousWinners, setExcludePreviousWinners] = React.useState(true);
  const [winnerCount, setWinnerCount] = React.useState(1);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [csvText, setCsvText] = React.useState("");
  const [showCsvBox, setShowCsvBox] = React.useState(false);

  const [drawResult, setDrawResult] = React.useState<GiveawayDrawLog | null>(null);

  const parsedVideoId = extractYouTubeVideoId(videoUrl);

  const filteredPreview = React.useMemo(() => {
    const kw = requiredKeyword.trim().toLowerCase();
    const seen = new Set<string>();
    const list: GiveawayComment[] = [];

    for (const c of comments) {
      if (kw && !c.commentText.toLowerCase().includes(kw)) continue;
      const key = c.username.trim().toLowerCase().replace(/^@/, "");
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

  const handleFetchComments = async (appendPageToken?: string) => {
    const isLoadMore = Boolean(appendPageToken);
    if (isLoadMore) setLoadingMore(true);
    else {
      setFetching(true);
      setNextPageToken(null);
      setDrawResult(null);
    }
    setApiUnconfiguredMsg(null);

    try {
      const res = await fetch("/api/giveaways/youtube/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: videoUrl,
          maxPages: 3,
          pageToken: appendPageToken,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.videoTitle) setGiveawayTitle(data.videoTitle);
        if (data.channelTitle) setVideoChannel(data.channelTitle);
        setApiUnconfiguredMsg(data.error || "Unable to fetch comments.");
        toast({
          title: "YouTube Comment Access Restricted",
          description: data.error || "Unable to fetch comments.",
          type: "error",
        });
        return;
      }

      if (data.configured === false) {
        setApiUnconfiguredMsg(data.message);
        toast({
          title: "YouTube API Key Not Configured",
          description: "Use CSV Import fallback below.",
          type: "info",
        });
        return;
      }

      const incoming = (data.comments || []) as GiveawayComment[];
      setComments((prev) => (isLoadMore ? [...prev, ...incoming] : incoming));
      setNextPageToken(data.nextPageToken || null);
      setDataSource("official_api");
      if (data.videoTitle && !isLoadMore) setGiveawayTitle(data.videoTitle);
      if (data.channelTitle) setVideoChannel(data.channelTitle);
      if (data.channelId) setHostChannelId(data.channelId);
      if (data.videoThumbnail) setVideoThumbnail(data.videoThumbnail);
      if (data.channelAvatarUrl) setChannelAvatarUrl(data.channelAvatarUrl);
      if (!isLoadMore && incoming.length > 0) setFlowOpen(true);
      toast({
        title: isLoadMore ? "More comments loaded" : "Live comments imported",
        description: `Loaded ${incoming.length} comments via YouTube Data API v3.`,
        type: "success",
      });
    } catch {
      toast({
        title: "Network error",
        description: "Could not reach YouTube comments route.",
        type: "error",
      });
    } finally {
      setFetching(false);
      setLoadingMore(false);
    }
  };

  const handleLoadSample = () => {
    setComments(SAMPLE_YT_COMMENTS);
    setDataSource("sample_dataset");
    setDrawResult(null);
    toast({
      title: "Sample dataset loaded",
      description: "Loaded 7 sample comments (marked as sample_dataset).",
      type: "info",
    });
  };

  const handleParseCsv = () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: GiveawayComment[] = lines.map((line, i) => {
      const [userPart, ...commentParts] = line.split(",");
      const username = (userPart || `@user_${i + 1}`).trim();
      return {
        id: `csv-${i}-${Date.now()}`,
        username: username.startsWith("@") ? username : `@${username}`,
        commentText: commentParts.join(",").trim() || "#LUCKYARENA entry",
        commentedAt: new Date().toISOString(),
      };
    });
    setComments(parsed);
    setDataSource("csv_import");
    setShowCsvBox(false);
    toast({
      title: "CSV entries imported",
      description: `Imported ${parsed.length} participant comments.`,
      type: "success",
    });
  };

  const handlePickWinner = async () => {
    if (comments.length === 0) {
      toast({
        title: "No comments loaded",
        description: "Fetch comments from YouTube or load CSV/Sample entries first.",
        type: "error",
      });
      return;
    }

    setDrawing(true);
    setDrawResult(null);

    // Slot-roll visual reveal while server executes crypto.randomInt
    const poolNames =
      filteredPreview.length > 0
        ? filteredPreview.map((c) => c.username)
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
            platform: "youtube",
            sourceUrl: videoUrl,
            hostChannelId,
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
          title: "Draw could not complete",
          description: data.error || "Check eligibility filters.",
          type: "error",
        });
        return;
      }

      setDrawResult(data.draw);
      toast({
        title: "Winner selected",
        description: `${data.draw.winners
          .map((w: { username: string }) => w.username)
          .join(", ")} drawn via crypto.randomInt.`,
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
      title="YouTube Comment Picker"
      subtitle="Validate video IDs, import comments via YouTube Data API v3, filter duplicates, and draw verified winners"
    >
      <GiveawayLaunchProfileBar
        giveawayKey="gw-yt-live"
        giveawayTitle={giveawayTitle}
        prizeTitle={prizeTitle}
        platform="youtube"
      />
      {apiUnconfiguredMsg && (
        <ConfigNoticeBanner
          title={
            apiUnconfiguredMsg.includes("YOUTUBE_API_KEY")
              ? "YouTube Data API v3 Key Missing"
              : "YouTube Comment Access Notice"
          }
          message={apiUnconfiguredMsg}
        />
      )}

      {/* Step 1: Video Input & Metadata */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-base font-semibold text-[#F5F5FF]">
              <YoutubeIcon className="h-4.5 w-4.5 text-red-400" />
              Video Link &amp; Details
            </h2>
            {parsedVideoId ? (
              <Badge variant="neutral">ID: {parsedVideoId}</Badge>
            ) : videoUrl.trim() ? (
              <Badge variant="danger">Invalid URL</Badge>
            ) : null}
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="yt-url"
                className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
              >
                YouTube Video URL or 11-Character ID
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Input
                  id="yt-url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                />
                <Button
                  onClick={() => handleFetchComments()}
                  disabled={fetching || !parsedVideoId}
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
              {videoChannel && (
                <p className="mt-1.5 text-xs text-[#A78BFA]">
                  Channel: {videoChannel}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="yt-title"
                  className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                >
                  Giveaway Campaign Title
                </label>
                <Input
                  id="yt-title"
                  value={giveawayTitle}
                  onChange={(e) => setGiveawayTitle(e.target.value)}
                />
              </div>
              <div>
                <label
                  htmlFor="yt-prize"
                  className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                >
                  Prize Description
                </label>
                <Input
                  id="yt-prize"
                  value={prizeTitle}
                  onChange={(e) => setPrizeTitle(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 border-t border-[#302D55] pt-4">
              <Button variant="outline" size="sm" onClick={handleLoadSample}>
                <Sparkles className="h-3.5 w-3.5" />
                Load Sample Dataset
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCsvBox((v) => !v)}
              >
                <Upload className="h-3.5 w-3.5" />
                Import CSV / Bulk Comments
              </Button>
              <span className="ml-auto flex items-center gap-3 text-xs text-[#A5A4C4]">
                {nextPageToken && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={loadingMore}
                    onClick={() => handleFetchComments(nextPageToken)}
                  >
                    {loadingMore ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    Load More Pages
                  </Button>
                )}
                <span>
                  Imported:{" "}
                  <strong className="text-[#F5F5FF]">{comments.length}</strong>{" "}
                  comments
                </span>
              </span>
            </div>

            {showCsvBox && (
              <div className="space-y-2 rounded-lg border border-[#302D55] bg-[#100F26] p-4">
                <label
                  htmlFor="yt-csv"
                  className="block text-xs font-medium text-[#A5A4C4]"
                >
                  Paste one participant per line (`@username, comment text`)
                </label>
                <Textarea
                  id="yt-csv"
                  rows={4}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="@PlayerOne, Entering #LUCKYARENA!&#10;@PlayerTwo, Awesome stream #LUCKYARENA"
                />
                <Button size="sm" onClick={handleParseCsv}>
                  Apply Imported Comments
                </Button>
              </div>
            )}
          </div>
        </Card>

        {/* Filter Rules & Draw Controls */}
        <Card className="flex flex-col justify-between p-6">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F5F5FF]">
              Filter Rules
            </h2>

            <div className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="yt-keyword"
                  className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                >
                  Required Keyword (Optional)
                </label>
                <Input
                  id="yt-keyword"
                  value={requiredKeyword}
                  onChange={(e) => setRequiredKeyword(e.target.value)}
                  placeholder="Leave blank for all comments"
                />
              </div>

              <div>
                <label
                  htmlFor="yt-winners"
                  className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                >
                  Number of Winners
                </label>
                <Input
                  id="yt-winners"
                  type="number"
                  min={1}
                  max={25}
                  value={winnerCount}
                  onChange={(e) => setWinnerCount(Number(e.target.value || 1))}
                />
              </div>

              <ToggleSwitch
                id="yt-dedupe"
                label="Unique users only"
                description="Count one entry per channel"
                checked={deduplicateUsers}
                onChange={setDeduplicateUsers}
              />

              <ToggleSwitch
                id="yt-exclude"
                label="Exclude past winners"
                description="Skip users who won earlier"
                checked={excludePreviousWinners}
                onChange={setExcludePreviousWinners}
              />
            </div>
          </div>

          <div className="mt-6 border-t border-[#302D55] pt-4">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="text-[#A5A4C4]">Eligible Pool</span>
              <span className="font-semibold text-[#A78BFA]">
                {filteredPreview.length} / {comments.length}
              </span>
            </div>
            <div className="space-y-2">
              <Button
                onClick={() => setFlowOpen(true)}
                disabled={filteredPreview.length === 0}
                size="lg"
                className="w-full"
              >
                <Sparkles className="h-4 w-4" />
                Launch Giveaway Popup &amp; Plot IDs
              </Button>
              <Button
                variant="outline"
                onClick={handlePickWinner}
                disabled={drawing || filteredPreview.length === 0}
                size="sm"
                className="w-full"
              >
                {drawing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Quick Drawing...
                  </>
                ) : (
                  "Quick Draw Without Popup"
                )}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Animated Winner Reveal Stage */}
      {drawing && (
        <Card className="border-[#A78BFA]/60 bg-[#171632] p-10 text-center">
          <p className="text-xs font-semibold tracking-[0.22em] text-[#A78BFA] uppercase">
            Server-Side Cryptographic Selection
          </p>
          <motion.p
            key={rollingName}
            initial={{ opacity: 0.4, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-display mt-3 text-4xl font-semibold text-[#F5F5FF]"
          >
            {rollingName || "Shuffling Pool..."}
          </motion.p>
        </Card>
      )}

      {drawResult && <WinnerCertificateCard draw={drawResult} triggerConfetti />}

      {/* Imported Comments Table */}
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
              Eligible Comment Pool ({filteredPreview.length})
            </h2>
            <p className="text-xs text-[#A5A4C4]">
              Source: {dataSource.replace("_", " ")} · Deduplication{" "}
              {deduplicateUsers ? "enabled" : "off"}
            </p>
          </div>
          <div className="w-full sm:w-64">
            <Input
              aria-label="Filter loaded comments"
              placeholder="Search username or text..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-4">
          {filteredPreview.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No Comments Loaded Yet"
              description="Enter a YouTube URL and click Fetch Comments, or load the Sample Dataset / CSV import to test the cryptographic winner engine."
              action={
                <Button variant="outline" onClick={handleLoadSample}>
                  Load Sample Comments
                </Button>
              }
            />
          ) : (
            <div className="max-h-96 overflow-auto rounded-xl border border-[#302D55]">
              <table className="w-full min-w-[440px] text-left text-sm">
                <thead className="sticky top-0 border-b border-[#302D55] bg-[#171632] text-xs text-[#A5A4C4] uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Username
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
                  {filteredPreview.map((c) => (
                    <tr key={c.id} className="hover:bg-[#1D1B3B]/60">
                      <td className="px-4 py-3 font-medium text-[#F5F5FF]">
                        <div>{c.username}</div>
                        {(c.authorChannelId || c.platformAccountId) && (
                          <div className="font-mono text-[10px] text-[#A78BFA]">
                            ID: {c.authorChannelId || c.platformAccountId}
                          </div>
                        )}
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

      <GiveawayFlowModal
        open={flowOpen}
        onClose={() => setFlowOpen(false)}
        platform="youtube"
        giveawayTitle={giveawayTitle}
        prizeTitle={prizeTitle}
        sourceUrl={videoUrl}
        hostUsername={videoChannel || "@YouTubeCreator"}
        hostChannelId={hostChannelId}
        hostAvatarUrl={channelAvatarUrl}
        thumbnailUrl={videoThumbnail}
        comments={comments}
        dataSource={dataSource}
        initialWinnerCount={winnerCount}
        initialKeyword={requiredKeyword}
        initialDeduplicate={deduplicateUsers}
        initialExcludePrevious={excludePreviousWinners}
        onDrawCompleted={(d) => setDrawResult(d)}
      />
    </AppShell>
  );
}
