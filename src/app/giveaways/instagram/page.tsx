"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  Info,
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
  EmptyState,
  Input,
  Textarea,
  ToggleSwitch,
} from "@/components/ui/primitives";
import { WinnerCertificateCard } from "@/components/giveaways/WinnerCertificateCard";
import { GiveawayLaunchProfileBar } from "@/components/giveaways/GiveawayLaunchProfileBar";
import { GiveawayFlowModal } from "@/components/giveaways/GiveawayFlowModal";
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
    commentText: "Second comment for boost #ARENA",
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
  const [postThumbnailUrl, setPostThumbnailUrl] = React.useState<string | undefined>(undefined);
  const [flowOpen, setFlowOpen] = React.useState(false);
  const [apiNotice, setApiNotice] = React.useState<string | null>(null);
  const [oauthUrl, setOauthUrl] = React.useState<string | null>(null);
  const [mediaList, setMediaList] = React.useState<IgMediaItem[]>([]);
  const [selectedMediaId, setSelectedMediaId] = React.useState("");
  const [fetching, setFetching] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);

  const [giveawayTitle, setGiveawayTitle] = React.useState(
    "Instagram Giveaway"
  );
  const [prizeTitle, setPrizeTitle] = React.useState("Grand Giveaway Prize");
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
  const [showTokenBox, setShowTokenBox] = React.useState(false);
  const [manualAccessToken, setManualAccessToken] = React.useState("");
  const [graphHost, setGraphHost] = React.useState<"facebook" | "instagram">(
    "facebook"
  );

  const [drawing, setDrawing] = React.useState(false);
  const [rollingName, setRollingName] = React.useState<string | null>(null);
  const [drawResult, setDrawResult] = React.useState<GiveawayDrawLog | null>(null);

  const parsedShortcode = extractInstagramShortcode(postUrl);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const igError = params.get("ig_error");
    const igStatus = params.get("ig");

    fetch("/api/giveaways/instagram/comments")
      .then((r) => r.json())
      .then((d) => {
        setMetaConfigured(Boolean(d.configured));
        setIgConnected(Boolean(d.connected));
        if (d.oauthUrl) setOauthUrl(d.oauthUrl);

        if (igError) {
          setApiNotice(igError);
          toast({
            title: "Instagram connection error",
            description: igError,
            type: "error",
          });
        } else if (igStatus === "connected") {
          toast({
            title: "Instagram account connected",
            description: "Paste your post or reel link and click Fetch Comments.",
            type: "success",
          });
        }

        if (d.connected) {
          fetch("/api/giveaways/instagram/media")
            .then((mr) => mr.json())
            .then((md) => {
              if (md.igUsername) setIgUsername(md.igUsername);
              setMediaList(md.media || []);
            })
            .catch(() => { });
        }
      })
      .catch(() => { });
  }, [toast]);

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

  const handleFetchByLink = async (
    appendCursor?: string,
    overrideMediaId?: string
  ) => {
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
          accessToken: manualAccessToken.trim() || undefined,
          graphHost,
          maxPages: 3,
          after: appendCursor,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setApiNotice(data.error || "Unable to fetch comments for this link.");
        toast({
          title: "Could not load comments",
          description: data.error || "Check the post link or account connection.",
          type: "error",
        });
        return;
      }

      if (data.configured === false || data.needsOAuth) {
        const noticeMsg = data.needsOAuth
          ? "Connect your Instagram Professional account first using Meta OAuth to pull live comments from this link."
          : "Live Instagram fetching is not enabled on this server yet (META_APP_ID & META_APP_SECRET are empty). You can paste comments from this post or load sample entries below.";
        setApiNotice(noticeMsg);
        toast({
          title: data.needsOAuth
            ? "Connect Instagram account"
            : "Meta API not configured on server",
          description: noticeMsg,
          type: "info",
        });
        return;
      }

      const incoming = (data.comments || []) as GiveawayComment[];
      setComments((prev) => (isMore ? [...prev, ...incoming] : incoming));
      setNextCursor(data.nextCursor || null);
      if (data.mediaId) setSelectedMediaId(data.mediaId);
      if (data.graphHost === "instagram" || data.graphHost === "facebook") {
        setGraphHost(data.graphHost);
      }
      if (data.igUsername) setIgUsername(data.igUsername);
      if (data.postThumbnailUrl) setPostThumbnailUrl(data.postThumbnailUrl);
      if (data.postCaption && !isMore) {
        setGiveawayTitle(data.postCaption.slice(0, 64));
      }
      setDataSource("official_api");
      if (!isMore && incoming.length > 0) setFlowOpen(true);
      toast({
        title: isMore ? "Loaded more comments" : "Comments imported",
        description: `${incoming.length} comments fetched from Instagram.`,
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
    setApiNotice(null);
    toast({
      title: "Sample comments loaded",
      description: "5 sample entries ready to test the picker.",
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
      let handle = "";
      let comment = "";
      if (line.includes(",")) {
        const [u, ...rest] = line.split(",");
        handle = (u || "").trim();
        comment = rest.join(",").trim();
      } else {
        const parts = line.split(/\s+/);
        handle = (parts[0] || "").trim();
        comment = parts.slice(1).join(" ").trim();
      }
      const cleanHandle = (handle || `ig_user_${i + 1}`).replace(/^@+/, "");
      return {
        id: `ig-man-${i}-${Date.now()}`,
        username: `@${cleanHandle}`,
        commentText: comment || "Giveaway entry",
        commentedAt: new Date().toISOString(),
      };
    });
    setComments(imported);
    setDataSource("manual_entry");
    setShowPasteBox(false);
    setDrawResult(null);
    setApiNotice(null);
    toast({
      title: "Entries added",
      description: `Loaded ${imported.length} participants.`,
      type: "success",
    });
  };

  const handleDraw = async () => {
    if (comments.length === 0) {
      toast({
        title: "No comments loaded",
        description: "Fetch comments from an Instagram link first.",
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
            sourceUrl:
              postUrl.trim() ||
              (selectedMediaId
                ? `https://instagram.com/p/${selectedMediaId}`
                : undefined),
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
        title: "Winner selected",
        description: `Drawn from ${data.eligibleCount} eligible entries.`,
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
      subtitle="Pick an unbiased winner from any Instagram post or reel link"
    >
      <GiveawayLaunchProfileBar
        giveawayKey="gw-ig-live"
        giveawayTitle={giveawayTitle}
        prizeTitle={prizeTitle}
        platform="instagram"
      />
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Post Link & Details */}
        <Card className="p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display flex items-center gap-2 text-base font-semibold text-[#F5F5FF]">
              <InstagramIcon className="h-4.5 w-4.5 text-pink-400" />
              Post or Reel Link
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              {parsedShortcode && (
                <Badge variant="neutral">Post {parsedShortcode}</Badge>
              )}
              {postUrl.trim() && !parsedShortcode && (
                <Badge variant="danger">Invalid URL</Badge>
              )}
              {igConnected ? (
                <Button size="sm" variant="outline" onClick={handleDisconnect}>
                  {igUsername || "Connected"} · Disconnect
                </Button>
              ) : metaConfigured && oauthUrl ? (
                <a
                  href={oauthUrl}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#302D55] bg-[#171632] px-3 text-xs font-medium text-[#F5F5FF] hover:border-pink-400/70"
                >
                  <Link2 className="h-3.5 w-3.5 text-pink-400" />
                  Connect Account
                </a>
              ) : null}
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
                  placeholder="https://www.instagram.com/p/..."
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
            </div>

            {apiNotice && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#302D55] bg-[#171632] px-4 py-3 text-xs leading-relaxed text-[#A5A4C4]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#A78BFA]" />
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <p className="text-[#F5F5FF]">{apiNotice}</p>
                    <p>
                      Meta&apos;s official API only allows fetching comments from
                      Instagram Professional (Creator/Business) accounts via Meta
                      OAuth—unlike YouTube, there is no public API key for random
                      posts.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {metaConfigured && !igConnected && oauthUrl && (
                      <a
                        href={oauthUrl}
                        className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-[#6366F1] px-2.5 text-[11px] font-medium text-[#F5F5FF] hover:bg-[#5558E6]"
                      >
                        <Link2 className="h-3 w-3" />
                        Connect Instagram
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowTokenBox((v) => !v)}
                      className="inline-flex h-7 items-center rounded-lg border border-[#302D55] bg-[#1D1B3B] px-2.5 text-[11px] font-medium text-[#F5F5FF] hover:border-[#6366F1]"
                    >
                      Use Meta Access Token
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPasteBox(true)}
                      className="inline-flex h-7 items-center rounded-lg border border-[#302D55] bg-[#1D1B3B] px-2.5 text-[11px] font-medium text-[#F5F5FF] hover:border-[#6366F1]"
                    >
                      Paste Comments Now
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadSamplePost}
                      className="inline-flex h-7 items-center rounded-lg border border-[#302D55] bg-[#100F26] px-2.5 text-[11px] font-medium text-[#A78BFA] hover:border-[#6366F1]"
                    >
                      Load Sample Comments
                    </button>
                  </div>
                </div>
              </div>
            )}

            {igConnected && mediaList.length > 0 && (
              <div className="rounded-xl border border-[#302D55] bg-[#171632] p-3.5">
                <p className="mb-2 text-xs font-medium text-[#A5A4C4]">
                  Recent posts on {igUsername}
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
                      className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${selectedMediaId === post.id
                        ? "border-pink-400 bg-pink-500/10"
                        : "border-[#302D55] bg-[#100F26] hover:border-[#6366F1]"
                        }`}
                    >
                      <span className="line-clamp-1 font-medium text-[#F5F5FF]">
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
                  Giveaway Title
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
                  Prize
                </label>
                <Input
                  id="ig-prize"
                  value={prizeTitle}
                  onChange={(e) => setPrizeTitle(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[#302D55] pt-4 text-xs">
              <button
                type="button"
                onClick={handleLoadSamplePost}
                className="font-medium text-[#A78BFA] hover:text-[#F5F5FF]"
              >
                Load sample comments
              </button>
              <span className="text-[#302D55]">•</span>
              <button
                type="button"
                onClick={() => setShowPasteBox((v) => !v)}
                className="font-medium text-[#A5A4C4] hover:text-[#F5F5FF]"
              >
                {showPasteBox ? "Hide manual paste" : "Paste comments manually"}
              </button>
              <span className="text-[#302D55]">•</span>
              <button
                type="button"
                onClick={() => setShowTokenBox((v) => !v)}
                className="font-medium text-[#A5A4C4] hover:text-[#F5F5FF]"
              >
                {showTokenBox ? "Hide Meta token" : "Use Meta Access Token"}
              </button>
              <span className="ml-auto flex items-center gap-3 text-[#A5A4C4]">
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
                    Load More
                  </Button>
                )}
                <span>
                  Loaded:{" "}
                  <strong className="tabular-nums text-[#F5F5FF]">
                    {comments.length}
                  </strong>
                </span>
              </span>
            </div>

            {showTokenBox && (
              <div className="space-y-2.5 rounded-xl border border-[#302D55] bg-[#100F26] p-4">
                <label
                  htmlFor="ig-token"
                  className="block text-xs font-medium text-[#A5A4C4]"
                >
                  Meta Graph API Access Token (Creator / Business account only)
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="ig-token"
                    type="password"
                    value={manualAccessToken}
                    onChange={(e) => setManualAccessToken(e.target.value)}
                    placeholder="Paste EAAB... or IGAA... Graph API token"
                  />
                  <Button
                    size="sm"
                    onClick={() => handleFetchByLink()}
                    disabled={fetching || !manualAccessToken.trim() || !parsedShortcode}
                    className="shrink-0"
                  >
                    {fetching ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    Fetch with Token
                  </Button>
                </div>
                <p className="text-[11px] text-[#A5A4C4]">
                  Supports both Facebook Login (linked Page) and Instagram Login Graph API tokens for posts owned by your connected Professional account.
                </p>
              </div>
            )}

            {showPasteBox && (
              <div className="space-y-2.5 rounded-xl border border-[#302D55] bg-[#100F26] p-4">
                <label
                  htmlFor="ig-paste"
                  className="block text-xs font-medium text-[#A5A4C4]"
                >
                  Paste one participant per line (`@username, comment`)
                </label>
                <Textarea
                  id="ig-paste"
                  rows={4}
                  value={pasteInput}
                  onChange={(e) => setPasteInput(e.target.value)}
                  placeholder="@creator_fan, Entering!&#10;@gamer_two, Good luck!"
                />
                <Button size="sm" onClick={handleApplyPaste}>
                  Apply Entries
                </Button>
              </div>
            )}
          </div>
        </Card>

        {/* Right: Filter Rules */}
        <Card className="flex flex-col justify-between p-6">
          <div className="space-y-4">
            <h2 className="font-display text-base font-semibold text-[#F5F5FF]">
              Filter Rules
            </h2>
            <div>
              <label
                htmlFor="ig-kw"
                className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
              >
                Required Keyword (Optional)
              </label>
              <Input
                id="ig-kw"
                value={requiredKeyword}
                onChange={(e) => setRequiredKeyword(e.target.value)}
                placeholder="e.g. #giveaway"
              />
            </div>
            <div>
              <label
                htmlFor="ig-cnt"
                className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
              >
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

            <ToggleSwitch
              id="ig-dedupe"
              label="Unique users only"
              description="Count one entry per account"
              checked={deduplicateUsers}
              onChange={setDeduplicateUsers}
            />
            <ToggleSwitch
              id="ig-exclude"
              label="Exclude past winners"
              description="Skip users who won earlier"
              checked={excludePreviousWinners}
              onChange={setExcludePreviousWinners}
            />
          </div>

          <div className="mt-6 border-t border-[#302D55] pt-4">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="text-[#A5A4C4]">Eligible entries</span>
              <span className="tabular-nums font-semibold text-[#F5F5FF]">
                {filteredComments.length} / {comments.length}
              </span>
            </div>
            <div className="space-y-2">
              <Button
                onClick={() => setFlowOpen(true)}
                disabled={filteredComments.length === 0}
                size="lg"
                className="w-full"
              >
                <Sparkles className="h-4 w-4" />
                Launch Giveaway Popup &amp; Plot IDs
              </Button>
              <Button
                variant="outline"
                onClick={handleDraw}
                disabled={drawing || filteredComments.length === 0}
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

      {/* Suspense Reveal */}
      {drawing && (
        <Card className="border-pink-500/50 bg-[#171632] p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-pink-400/40 bg-pink-500/15 text-pink-300">
            <Trophy className="h-6 w-6 animate-pulse" aria-hidden="true" />
          </div>
          <p className="text-xs font-semibold tracking-widest text-pink-300 uppercase">
            Selecting Winner
          </p>
          <motion.p
            key={rollingName}
            initial={{ opacity: 0.4, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-display mt-3 text-3xl font-bold text-[#F5F5FF] sm:text-5xl"
          >
            {rollingName || "Shuffling entries..."}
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
            <h2 className="font-display text-base font-semibold text-[#F5F5FF]">
              Entries ({filteredComments.length})
            </h2>
            <p className="text-xs text-[#A5A4C4]">
              {deduplicateUsers ? "Duplicate users removed" : "All comments included"}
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
              title="No comments loaded yet"
              description="Paste an Instagram post or reel URL above and click Fetch Comments to begin."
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
                        <div>{c.username}</div>
                        {(c.platformAccountId || c.externalCommentId) && (
                          <div className="font-mono text-[10px] text-[#A78BFA]">
                            ID: {c.platformAccountId || c.externalCommentId}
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
        platform="instagram"
        giveawayTitle={giveawayTitle}
        prizeTitle={prizeTitle}
        sourceUrl={postUrl}
        hostUsername={igUsername || "@InstagramCreator"}
        thumbnailUrl={postThumbnailUrl}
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
