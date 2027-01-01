"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Info,
  Loader2,
  MessageSquare,
  Radio,
  Search,
  Sparkles,
  ThumbsUp,
  Upload,
  UserCheck,
  Users,
  XCircle,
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
  Select,
  Textarea,
  ToggleSwitch,
} from "@/components/ui/primitives";
import { WinnerCertificateCard } from "@/components/giveaways/WinnerCertificateCard";
import { GiveawayLaunchProfileBar } from "@/components/giveaways/GiveawayLaunchProfileBar";
import { GiveawayFlowModal } from "@/components/giveaways/GiveawayFlowModal";
import { YouTubeLiveKeywordPanel } from "@/components/giveaways/YouTubeLiveKeywordPanel";
import { triggerCsvDownload } from "@/lib/csv";
import { useToast } from "@/components/ui/toast";
import { extractYouTubeVideoId, formatShortDate } from "@/lib/utils";
import type { GiveawayComment, GiveawayDrawLog } from "@/lib/types";

export default function YouTubeGiveawayPage() {
  const { toast } = useToast();
  const [videoUrl, setVideoUrl] = React.useState("");
  const [giveawayTitle, setGiveawayTitle] = React.useState(
    "YouTube Comment Giveaway"
  );
  const [prizeTitle, setPrizeTitle] = React.useState(
    "Grand Giveaway Prize"
  );
  const [apiConnected, setApiConnected] = React.useState<boolean | null>(null);
  const [fetching, setFetching] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [fetchingAll, setFetchingAll] = React.useState(false);
  const [nextPageToken, setNextPageToken] = React.useState<string | null>(null);
  const [totalStatCount, setTotalStatCount] = React.useState<number | null>(null);
  const [videoLikeCountStat, setVideoLikeCountStat] = React.useState<number | null>(null);
  const [pagesLoaded, setPagesLoaded] = React.useState(0);
  const [includeReplies, setIncludeReplies] = React.useState(false);
  const [requireSubscriberOnly, setRequireSubscriberOnly] = React.useState(false);
  const [strictPublicSubscribersOnly, setStrictPublicSubscribersOnly] = React.useState(false);
  const [checkingSubscribers, setCheckingSubscribers] = React.useState(false);
  const [subVerifySummary, setSubVerifySummary] = React.useState<{
    checked: number;
    subscribed: number;
    notSubscribed: number;
    privateSubs: number;
  } | null>(null);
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
    "official_api" | "csv_import"
  >("official_api");

  // Filters
  const [deduplicateUsers, setDeduplicateUsers] = React.useState(true);
  const [requiredKeyword, setRequiredKeyword] = React.useState("");
  const [minMentions, setMinMentions] = React.useState(0);
  const [minComments, setMinComments] = React.useState(1);
  const [excludedUsersText, setExcludedUsersText] = React.useState("");
  const [excludePreviousWinners, setExcludePreviousWinners] = React.useState(true);
  const [winnerCount, setWinnerCount] = React.useState(1);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [csvText, setCsvText] = React.useState("");
  const [showCsvBox, setShowCsvBox] = React.useState(false);

  const [drawResult, setDrawResult] = React.useState<GiveawayDrawLog | null>(null);
  const [ytTab, setYtTab] = React.useState<"comments" | "live">("comments");
  const lastAutoFetchedRef = React.useRef<string>("");

  const parsedVideoId = extractYouTubeVideoId(videoUrl);

  React.useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setApiConnected(Boolean(d?.integrations?.youtube)))
      .catch(() => setApiConnected(null));
  }, []);

  const excludedUsersList = React.useMemo(
    () =>
      excludedUsersText
        .split(/[\r\n,]+/)
        .map((v) => v.trim())
        .filter(Boolean),
    [excludedUsersText]
  );

  const filteredPreview = React.useMemo(() => {
    const kw = requiredKeyword.trim().toLowerCase();
    const blocked = new Set(
      excludedUsersList.map((b) => b.toLowerCase().replace(/^@/, ""))
    );

    const matched: GiveawayComment[] = [];
    for (const c of comments) {
      const key = c.username.trim().toLowerCase().replace(/^@/, "");
      if (!key || blocked.has(key)) continue;
      if (kw && !c.commentText.toLowerCase().includes(kw)) continue;
      if (minMentions > 0) {
        const mentions = c.commentText.match(/(?:^|\s)@[a-zA-Z0-9._]{2,}/g);
        if ((mentions ? mentions.length : 0) < minMentions) continue;
      }
      if (requireSubscriberOnly) {
        if (c.isSubscriber === false) continue;
        if (strictPublicSubscribersOnly && c.isSubscriber !== true) continue;
      }
      matched.push(c);
    }

    let minCountFiltered = matched;
    if (minComments > 1) {
      const counts = new Map<string, number>();
      for (const c of matched) {
        const key =
          c.authorChannelId ||
          c.platformAccountId ||
          c.username.trim().toLowerCase().replace(/^@/, "");
        counts.set(key, (counts.get(key) || 0) + 1);
      }
      minCountFiltered = matched.filter((c) => {
        const key =
          c.authorChannelId ||
          c.platformAccountId ||
          c.username.trim().toLowerCase().replace(/^@/, "");
        return (counts.get(key) || 0) >= minComments;
      });
    }

    const seen = new Set<string>();
    const list: GiveawayComment[] = [];
    for (const c of minCountFiltered) {
      const key = c.username.trim().toLowerCase().replace(/^@/, "");
      const acctId = (c.platformAccountId || c.authorChannelId || "").trim().toLowerCase();
      if (deduplicateUsers) {
        if (seen.has(`u:${key}`) || (acctId && seen.has(`id:${acctId}`))) continue;
        seen.add(`u:${key}`);
        if (acctId) seen.add(`id:${acctId}`);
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
  }, [
    comments,
    requiredKeyword,
    minMentions,
    minComments,
    excludedUsersList,
    deduplicateUsers,
    searchQuery,
    requireSubscriberOnly,
    strictPublicSubscribersOnly,
  ]);

  const handleVerifySubscribers = React.useCallback(
    async (sourceComments?: GiveawayComment[], targetHostId?: string) => {
      const activeComments = sourceComments || comments;
      const hostId = targetHostId || hostChannelId;
      if (!hostId || activeComments.length === 0) return;

      const uncheckedIds = Array.from(
        new Set(
          activeComments
            .filter((c) => !c.subscriptionStatus)
            .map((c) => c.authorChannelId || c.platformAccountId || "")
            .filter((id) => id.startsWith("UC"))
        )
      );

      if (uncheckedIds.length === 0) return;
      setCheckingSubscribers(true);
      try {
        const mergedMap: Record<
          string,
          {
            status:
              | "subscribed"
              | "not_subscribed"
              | "private_subscriptions"
              | "unavailable";
            isSubscriber?: boolean;
          }
        > = {};

        for (let i = 0; i < uncheckedIds.length; i += 100) {
          const batch = uncheckedIds.slice(i, i + 100);
          const res = await fetch("/api/giveaways/youtube/verify-subscribers", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              hostChannelId: hostId,
              channelIds: batch,
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            toast({
              title: "Subscription check failed",
              description: data.error || "Unable to query YouTube subscriptions.",
              type: "error",
            });
            break;
          }
          if (data.results) {
            Object.assign(mergedMap, data.results);
          }
          if (data.summary?.quotaExceeded) {
            toast({
              title: "YouTube API quota reached",
              description: "Verified as many commenters as quota allowed.",
              type: "info",
            });
            break;
          }
        }

        setComments((prev) => {
          const next = prev.map((c) => {
            const chId = c.authorChannelId || c.platformAccountId || "";
            const found = chId ? mergedMap[chId] : undefined;
            if (!found) return c;
            return {
              ...c,
              subscriptionStatus: found.status,
              isSubscriber: found.isSubscriber,
            };
          });

          const uniqueByChannel = new Map<string, GiveawayComment>();
          for (const item of next) {
            const chId = item.authorChannelId || item.platformAccountId || item.id;
            if (!uniqueByChannel.has(chId)) uniqueByChannel.set(chId, item);
          }
          let subscribed = 0;
          let notSubscribed = 0;
          let privateSubs = 0;
          let checked = 0;
          for (const u of uniqueByChannel.values()) {
            if (!u.subscriptionStatus) continue;
            checked += 1;
            if (u.subscriptionStatus === "subscribed") subscribed += 1;
            else if (u.subscriptionStatus === "not_subscribed") notSubscribed += 1;
            else if (u.subscriptionStatus === "private_subscriptions") privateSubs += 1;
          }
          setSubVerifySummary({ checked, subscribed, notSubscribed, privateSubs });
          return next;
        });

        toast({
          title: "Subscription check finished",
          description: "Verified public YouTube channel subscriptions for commenters.",
          type: "success",
        });
      } finally {
        setCheckingSubscribers(false);
      }
    },
    [comments, hostChannelId, toast]
  );

  const handleFetchComments = React.useCallback(
    async (appendPageToken?: string, options?: { autoOpenModal?: boolean }) => {
      const isLoadMore = Boolean(appendPageToken);
      if (!parsedVideoId) return;
      if (isLoadMore) setLoadingMore(true);
      else {
        setFetching(true);
        setNextPageToken(null);
        setDrawResult(null);
        setPagesLoaded(0);
      }
      setApiUnconfiguredMsg(null);

      try {
        const res = await fetch("/api/giveaways/youtube/comments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: videoUrl,
            maxPages: 15,
            includeReplies,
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
          setApiConnected(false);
          setApiUnconfiguredMsg(data.message);
          toast({
            title: "YouTube API Key Not Configured",
            description: data.message,
            type: "error",
          });
          return;
        }

        setApiConnected(true);
        const incoming = (data.comments || []) as GiveawayComment[];
        const mergeUnique = (prev: GiveawayComment[], batch: GiveawayComment[]) => {
          const seen = new Set(prev.map((c) => c.id));
          return [...prev, ...batch.filter((c) => !seen.has(c.id))];
        };

        let mergedComments = isLoadMore
          ? mergeUnique(comments, incoming)
          : incoming;
        let nextCursor: string | null = data.nextPageToken || null;
        let totalPagesCount = Number(data.pagesFetched || 1);

        // Automatically continue draining remaining pages on fresh URL fetch (up to 6,500 comments) so all comments load cleanly
        if (!isLoadMore && nextCursor) {
          setFetchingAll(true);
          let autoRounds = 0;
          while (nextCursor && autoRounds < 2) {
            const nextRes: Response = await fetch("/api/giveaways/youtube/comments", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                url: videoUrl,
                maxPages: 25,
                includeReplies,
                pageToken: nextCursor,
              }),
            });
            const nextData: {
              comments?: GiveawayComment[];
              pagesFetched?: number;
              nextPageToken?: string | null;
            } = await nextRes.json();
            if (!nextRes.ok || !Array.isArray(nextData.comments)) break;
            mergedComments = mergeUnique(mergedComments, nextData.comments);
            totalPagesCount += Number(nextData.pagesFetched || 1);
            nextCursor = nextData.nextPageToken || null;
            autoRounds += 1;
          }
          setFetchingAll(false);
        }

        setComments((prev) =>
          isLoadMore ? mergeUnique(prev, incoming) : mergedComments
        );
        setNextPageToken(nextCursor);
        setPagesLoaded((prev) =>
          isLoadMore ? prev + Number(data.pagesFetched || 1) : totalPagesCount
        );
        if (typeof data.totalCommentCountStat === "number") {
          setTotalStatCount(data.totalCommentCountStat);
        }
        if (typeof data.videoLikeCountStat === "number") {
          setVideoLikeCountStat(data.videoLikeCountStat);
        }
        if (!isLoadMore) {
          setSubVerifySummary(null);
        }
        setDataSource("official_api");
        if (data.videoTitle && !isLoadMore) setGiveawayTitle(data.videoTitle);
        if (data.channelTitle) setVideoChannel(data.channelTitle);
        if (data.channelId) setHostChannelId(data.channelId);
        if (data.videoThumbnail) setVideoThumbnail(data.videoThumbnail);
        if (data.channelAvatarUrl) setChannelAvatarUrl(data.channelAvatarUrl);
        if (requireSubscriberOnly && !isLoadMore && (data.channelId || hostChannelId)) {
          void handleVerifySubscribers(mergedComments, data.channelId || hostChannelId);
        }
        if (!isLoadMore && mergedComments.length > 0 && options?.autoOpenModal !== false) {
          setFlowOpen(true);
        }
        toast({
          title: isLoadMore ? "More comments loaded" : "Live comments imported",
          description: `Loaded ${isLoadMore ? incoming.length : mergedComments.length} comments via YouTube Data API v3.`,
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
        setFetchingAll(false);
      }
    },
    [parsedVideoId, videoUrl, includeReplies, comments, requireSubscriberOnly, hostChannelId, handleVerifySubscribers, toast]
  );

  // Automatic fetch when a valid YouTube URL is entered (Requirement 5)
  React.useEffect(() => {
    if (!parsedVideoId || apiConnected === false) return;
    const fetchSig = `${parsedVideoId}:${includeReplies}`;
    if (lastAutoFetchedRef.current === fetchSig) return;

    const timer = setTimeout(() => {
      lastAutoFetchedRef.current = fetchSig;
      void handleFetchComments(undefined, { autoOpenModal: false });
    }, 550);
    return () => clearTimeout(timer);
  }, [parsedVideoId, includeReplies, apiConnected, handleFetchComments]);

  const handleFetchAllRemaining = async () => {
    let cursor = nextPageToken;
    if (!cursor || !parsedVideoId) return;
    setFetchingAll(true);
    try {
      let rounds = 0;
      while (cursor && rounds < 20) {
        const res: Response = await fetch("/api/giveaways/youtube/comments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: videoUrl,
            maxPages: 25,
            includeReplies,
            pageToken: cursor,
          }),
        });
        const data: {
          comments?: GiveawayComment[];
          pagesFetched?: number;
          nextPageToken?: string | null;
        } = await res.json();
        if (!res.ok || !Array.isArray(data.comments)) break;
        const incoming = data.comments as GiveawayComment[];
        setComments((prev) => {
          const seen = new Set(prev.map((c) => c.id));
          return [...prev, ...incoming.filter((c) => !seen.has(c.id))];
        });
        setPagesLoaded((p) => p + Number(data.pagesFetched || 1));
        cursor = data.nextPageToken || null;
        setNextPageToken(cursor);
        rounds += 1;
      }
      toast({
        title: "Pagination fetch complete",
        description: cursor
          ? "Loaded up to 50,000 more comments. Click again to load further pages."
          : "All available YouTube comments have been imported.",
        type: "success",
      });
    } finally {
      setFetchingAll(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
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
        commentText: commentParts.join(",").trim() || "CSV entry",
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
            minMentions,
            minComments,
            blockList: excludedUsersList,
            excludePreviousWinners,
            requireSubscriberOnly,
            strictPublicSubscribersOnly,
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

      {/* Switch between Standard Video Comments Picker & Live Stream Chat Keyword Picker */}
      <div className="mb-5 flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={() => setYtTab("comments")}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-all ${ytTab === "comments"
            ? "border-[#8B5CF6] bg-gradient-to-r from-[#8B5CF6]/25 to-[#FF3CAC]/20 text-[#F8FAFC] shadow-[0_8px_22px_-8px_rgba(139,92,246,0.65)]"
            : "border-[#232D4B] bg-[#111827] text-[#A5AEC8] hover:border-[#8B5CF6]"
            }`}
        >
          <MessageSquare className="h-4 w-4 text-[#00E5FF]" />
          Video / Shorts Comments Picker
        </button>
        <button
          type="button"
          onClick={() => setYtTab("live")}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-all ${ytTab === "live"
            ? "border-[#FF3CAC] bg-gradient-to-r from-[#FF3CAC]/25 to-[#00E5FF]/20 text-[#F8FAFC] shadow-[0_8px_22px_-8px_rgba(255,60,172,0.65)]"
            : "border-[#232D4B] bg-[#111827] text-[#A5AEC8] hover:border-[#FF3CAC]"
            }`}
        >
          <Radio className="h-4 w-4 animate-pulse text-[#FF3CAC]" />
          Live Stream Chat &amp; Keyword Winner
        </button>
      </div>

      {ytTab === "live" ? (
        <YouTubeLiveKeywordPanel initialUrl={videoUrl} />
      ) : (
        <>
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display flex items-center gap-2 text-base font-semibold text-[#F5F5FF]">
                  <YoutubeIcon className="h-4.5 w-4.5 text-red-400" />
                  Video Link &amp; Live Fetch
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {apiConnected === true && (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" />
                      YouTube API Connected
                    </Badge>
                  )}
                  {apiConnected === false && (
                    <Badge variant="danger">
                      <XCircle className="h-3 w-3" />
                      API Key Missing
                    </Badge>
                  )}
                  {parsedVideoId ? (
                    <Badge variant="neutral">ID: {parsedVideoId}</Badge>
                  ) : videoUrl.trim() ? (
                    <Badge variant="danger">Invalid URL</Badge>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="yt-url"
                    className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                  >
                    YouTube Video URL or 11-Character ID (auto-fetches on paste)
                  </label>
                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <Input
                      id="yt-url"
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                    />
                    <Button
                      onClick={() => void handleFetchComments()}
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
                  {(videoChannel || videoLikeCountStat !== null) && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      {videoChannel && (
                        <span className="text-[#A78BFA]">
                          Channel: {videoChannel}
                        </span>
                      )}
                      {videoLikeCountStat !== null && (
                        <Badge variant="primary">
                          <ThumbsUp className="h-3 w-3" />
                          {videoLikeCountStat.toLocaleString()} Video Likes
                        </Badge>
                      )}
                    </div>
                  )}
                </div>

                {(fetching || fetchingAll || comments.length > 0) && (
                  <div className="rounded-xl border border-[#302D55] bg-[#100F26] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#F5F5FF]">
                        {fetching
                          ? "Fetching comments via YouTube Data API v3..."
                          : fetchingAll
                            ? `Loading all remaining pages (${pagesLoaded} pages)...`
                            : `Imported ${comments.length.toLocaleString()}${totalStatCount ? ` / ~${totalStatCount.toLocaleString()}` : ""
                            } comments (${pagesLoaded} page${pagesLoaded === 1 ? "" : "s"})`}
                      </span>
                      <span className="tabular-nums text-[#A78BFA]">
                        {filteredPreview.length.toLocaleString()} eligible
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#171632]">
                      <div
                        className={`h-full rounded-full bg-[#6366F1] transition-all duration-300 ${fetching || fetchingAll ? "animate-pulse" : ""
                          }`}
                        style={{
                          width:
                            fetching
                              ? "35%"
                              : totalStatCount && totalStatCount > 0
                                ? `${Math.min(100, Math.round((comments.length / totalStatCount) * 100))}%`
                                : "100%",
                        }}
                      />
                    </div>
                  </div>
                )}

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
                  <div className="min-w-[200px]">
                    <ToggleSwitch
                      id="yt-replies"
                      label="Fetch Comment Replies"
                      description="Also include thread replies"
                      checked={includeReplies}
                      onChange={setIncludeReplies}
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowCsvBox((v) => !v)}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {showCsvBox ? "Hide CSV Fallback" : "CSV Fallback"}
                  </Button>
                  <span className="ml-auto flex flex-wrap items-center gap-2 text-xs text-[#A5A4C4]">
                    {nextPageToken && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={loadingMore || fetchingAll}
                          onClick={() => handleFetchComments(nextPageToken)}
                        >
                          {loadingMore ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : null}
                          Load Next Batch
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={loadingMore || fetchingAll}
                          onClick={handleFetchAllRemaining}
                        >
                          {fetchingAll ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : null}
                          Fetch All Pages
                        </Button>
                      </>
                    )}
                  </span>
                </div>

                {showCsvBox && (
                  <div className="space-y-2 rounded-lg border border-[#302D55] bg-[#100F26] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="yt-csv"
                        className="block text-xs font-medium text-[#A5A4C4]"
                      >
                        Upload CSV or paste exported rows (`@username, comment text`)
                      </label>
                      <input
                        type="file"
                        accept=".csv,.txt"
                        onChange={handleFileUpload}
                        className="text-xs text-[#A5A4C4]"
                      />
                    </div>
                    <Textarea
                      id="yt-csv"
                      rows={4}
                      value={csvText}
                      onChange={(e) => setCsvText(e.target.value)}
                      placeholder="@PlayerOne, Comment text"
                    />
                    <Button size="sm" onClick={handleParseCsv}>
                      Apply CSV File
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

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="yt-winners"
                        className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                      >
                        Winners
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
                    <div>
                      <label
                        htmlFor="yt-min-mentions"
                        className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                      >
                        Min @Mentions
                      </label>
                      <Select
                        id="yt-min-mentions"
                        value={minMentions}
                        onChange={(e) => setMinMentions(Number(e.target.value))}
                      >
                        <option value={0}>Any (0+)</option>
                        <option value={1}>1+ @mention</option>
                        <option value={2}>2+ @mentions</option>
                        <option value={3}>3+ @mentions</option>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="yt-min-comments"
                      className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                    >
                      Min Comments per User
                    </label>
                    <Select
                      id="yt-min-comments"
                      value={minComments}
                      onChange={(e) => setMinComments(Number(e.target.value))}
                    >
                      <option value={1}>At least 1 comment</option>
                      <option value={2}>At least 2 comments</option>
                      <option value={3}>At least 3 comments</option>
                      <option value={5}>At least 5 comments</option>
                    </Select>
                  </div>

                  <div>
                    <label
                      htmlFor="yt-exclude-users"
                      className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                    >
                      Exclude Usernames (Optional)
                    </label>
                    <Input
                      id="yt-exclude-users"
                      value={excludedUsersText}
                      onChange={(e) => setExcludedUsersText(e.target.value)}
                      placeholder="@bot_user, @spam_acc"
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

                  <div className="space-y-2 rounded-xl border border-[#321D57] bg-[#130A22] p-3">
                    <ToggleSwitch
                      id="yt-require-sub"
                      label="Require Channel Subscription"
                      description="Check YouTube public subscriptions & block non-subscribers"
                      checked={requireSubscriberOnly}
                      onChange={(nextVal) => {
                        setRequireSubscriberOnly(nextVal);
                        if (nextVal && hostChannelId && comments.length > 0) {
                          void handleVerifySubscribers(comments, hostChannelId);
                        }
                      }}
                    />

                    {requireSubscriberOnly && (
                      <>
                        <ToggleSwitch
                          id="yt-strict-sub"
                          label="Strict Public Subs Only"
                          description="Also exclude users whose subscriptions are hidden/private (403)"
                          checked={strictPublicSubscribersOnly}
                          onChange={setStrictPublicSubscribersOnly}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={checkingSubscribers || !hostChannelId || comments.length === 0}
                            onClick={() => void handleVerifySubscribers()}
                          >
                            {checkingSubscribers ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <UserCheck className="h-3.5 w-3.5" />
                            )}
                            {checkingSubscribers ? "Checking Subs..." : "Verify Subscribers"}
                          </Button>
                          {subVerifySummary && (
                            <span className="text-[#B4A7D6]">
                              Sub:{" "}
                              <strong className="text-emerald-300">
                                {subVerifySummary.subscribed}
                              </strong>{" "}
                              · Out:{" "}
                              <strong className="text-red-300">
                                {subVerifySummary.notSubscribed}
                              </strong>{" "}
                              · Private:{" "}
                              <strong className="text-amber-300">
                                {subVerifySummary.privateSubs}
                              </strong>
                            </span>
                          )}
                        </div>
                      </>
                    )}

                    <div className="flex items-start gap-2 rounded-lg border border-[#321D57] bg-[#090612] px-2.5 py-2 text-[11px] leading-relaxed text-[#B4A7D6]">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FBBF24]" />
                      <span>
                        <strong className="text-[#F8F7FF]">Like Check Limit:</strong>{" "}
                        YouTube API kisi bhi video ke individual likers ki list
                        expose nahi karta (only total video likes public hote hain),
                        isliye per-commenter like verify API se possible nahi hai.
                        Subscription check public accounts ke liye live chalta hai.
                      </span>
                    </div>
                  </div>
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
              <div className="flex flex-wrap items-center gap-2">
                {filteredPreview.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      triggerCsvDownload(
                        `youtube-participants-${parsedVideoId || "export"}.csv`,
                        ["Username", "Comment", "Timestamp", "ChannelID", "ProfileURL", "CommentURL", "Type"],
                        filteredPreview.map((c) => [
                          c.username,
                          c.commentText,
                          c.commentedAt,
                          c.authorChannelId || c.platformAccountId || "",
                          c.profileUrl || "",
                          c.directCommentUrl || "",
                          c.isReply ? "Reply" : "TopComment",
                        ])
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </Button>
                )}
                <div className="w-full sm:w-64">
                  <Input
                    aria-label="Filter loaded comments"
                    placeholder="Search username or text..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="mt-4">
              {filteredPreview.length === 0 ? (
                <EmptyState
                  icon={<Users className="h-5 w-5" />}
                  title={fetching ? "Importing Comments..." : "No Comments Loaded Yet"}
                  description="Paste any public YouTube video or Shorts URL above — comments load automatically from YouTube Data API v3."
                />
              ) : (
                <div className="max-h-96 overflow-auto rounded-xl border border-[#302D55]">
                  <table className="w-full min-w-[540px] text-left text-sm">
                    <thead className="sticky top-0 border-b border-[#302D55] bg-[#171632] text-xs text-[#A5A4C4] uppercase">
                      <tr>
                        <th scope="col" className="px-4 py-3">
                          Creator / Channel
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Comment
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Time
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          Direct Link
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#302D55] bg-[#100F26]">
                      {filteredPreview.map((c) => (
                        <tr key={c.id} className="hover:bg-[#1D1B3B]/60">
                          <td className="px-4 py-3 font-medium text-[#F5F5FF]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{c.username}</span>
                              {c.isReply && (
                                <Badge variant="neutral">
                                  <MessageSquare className="h-2.5 w-2.5" />
                                  Reply
                                </Badge>
                              )}
                              {c.subscriptionStatus === "subscribed" && (
                                <Badge variant="success">Subscribed</Badge>
                              )}
                              {c.subscriptionStatus === "not_subscribed" && (
                                <Badge variant="danger">Not Subscribed</Badge>
                              )}
                              {c.subscriptionStatus === "private_subscriptions" && (
                                <Badge variant="warning">Private Sub</Badge>
                              )}
                            </div>
                            {(c.authorChannelId || c.platformAccountId) && (
                              <div className="font-mono text-[10px] text-[#A78BFA]">
                                ID: {c.authorChannelId || c.platformAccountId}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-[#A5A4C4]">
                            {c.commentText}
                          </td>
                          <td className="tabular-nums whitespace-nowrap px-4 py-3 text-xs text-[#A5A4C4]">
                            {formatShortDate(c.commentedAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-1.5">
                              {c.directCommentUrl && (
                                <a
                                  href={c.directCommentUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-md border border-[#302D55] bg-[#171632] px-2 py-1 text-[11px] text-[#A78BFA] hover:border-[#6366F1]"
                                >
                                  Comment
                                  <ExternalLink className="h-2.5 w-2.5" />
                                </a>
                              )}
                              {c.profileUrl && (
                                <a
                                  href={c.profileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-md border border-[#302D55] bg-[#171632] px-2 py-1 text-[11px] text-[#F5F5FF] hover:border-[#6366F1]"
                                >
                                  Channel
                                  <ExternalLink className="h-2.5 w-2.5" />
                                </a>
                              )}
                            </div>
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
            initialMinMentions={minMentions}
            initialMinComments={minComments}
            initialExcludedUsers={excludedUsersList}
            initialDeduplicate={deduplicateUsers}
            initialExcludePrevious={excludePreviousWinners}
            initialRequireSubscriber={requireSubscriberOnly}
            initialStrictPublicSubs={strictPublicSubscribersOnly}
            onDrawCompleted={(d) => setDrawResult(d)}
          />
        </>
      )}
    </AppShell>
  );
}
