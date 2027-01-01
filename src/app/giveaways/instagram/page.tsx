"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Info,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trophy,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import { InstagramIcon } from "@/components/ui/brand-icons";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Textarea,
  ToggleSwitch,
} from "@/components/ui/primitives";
import { WinnerCertificateCard } from "@/components/giveaways/WinnerCertificateCard";
import { GiveawayLaunchProfileBar } from "@/components/giveaways/GiveawayLaunchProfileBar";
import { GiveawayFlowModal } from "@/components/giveaways/GiveawayFlowModal";
import { triggerCsvDownload } from "@/lib/csv";
import {
  parseInstagramBulkImport,
  parseTwoSectionColumns,
} from "@/lib/instagram-import";
import { useToast } from "@/components/ui/toast";
import {
  DEFAULT_EXTERNAL_IG_PICKER_URL,
  extractInstagramShortcode,
  formatShortDate,
  resolveSafeExternalUrl,
} from "@/lib/utils";
import type { GiveawayComment, GiveawayDrawLog } from "@/lib/types";

interface IgMediaItem {
  id: string;
  caption?: string;
  comments_count?: number;
  permalink?: string;
  shortcode?: string;
}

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
  const [fetchingAll, setFetchingAll] = React.useState(false);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [totalStatCount, setTotalStatCount] = React.useState<number | null>(null);
  const [pagesLoaded, setPagesLoaded] = React.useState(0);
  const [includeReplies, setIncludeReplies] = React.useState(false);

  const [giveawayTitle, setGiveawayTitle] = React.useState(
    "Instagram Giveaway"
  );
  const [prizeTitle, setPrizeTitle] = React.useState("Grand Giveaway Prize");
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
  const [showPasteBox, setShowPasteBox] = React.useState(false);
  const [pasteInput, setPasteInput] = React.useState("");
  const [importMode, setImportMode] = React.useState<"two_section" | "raw">(
    "two_section"
  );
  const [sectionUsernames, setSectionUsernames] = React.useState("");
  const [sectionComments, setSectionComments] = React.useState("");
  const [showTokenBox, setShowTokenBox] = React.useState(false);
  const [connectingToken, setConnectingToken] = React.useState(false);
  const [manualAccessToken, setManualAccessToken] = React.useState("");
  const [graphHost, setGraphHost] = React.useState<"facebook" | "instagram">(
    "facebook"
  );

  const [drawing, setDrawing] = React.useState(false);
  const [rollingName, setRollingName] = React.useState<string | null>(null);
  const [drawResult, setDrawResult] = React.useState<GiveawayDrawLog | null>(null);
  const [workspaceMode, setWorkspaceMode] = React.useState<"connected" | "official">(
    "connected"
  );
  const [embedReloadKey, setEmbedReloadKey] = React.useState(0);
  const lastAutoFetchedRef = React.useRef<string>("");

  const externalIgUrl = React.useMemo(
    () =>
      resolveSafeExternalUrl(
        process.env.NEXT_PUBLIC_EXTERNAL_IG_PICKER_URL,
        DEFAULT_EXTERNAL_IG_PICKER_URL
      ),
    []
  );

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
          setWorkspaceMode("official");
          setApiNotice(igError);
          toast({
            title: "Instagram connection error",
            description: igError,
            type: "error",
          });
        } else if (igStatus === "connected") {
          setWorkspaceMode("official");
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
              if (md.tokenExpired) {
                setIgConnected(false);
                if (md.error) setApiNotice(md.error);
                return;
              }
              if (md.graphHost === "instagram" || md.graphHost === "facebook") {
                setGraphHost(md.graphHost);
              }
              if (md.igUsername) setIgUsername(md.igUsername);
              setMediaList(md.media || []);
            })
            .catch(() => { });
        }
      })
      .catch(() => { });
  }, [toast]);

  const excludedUsersList = React.useMemo(
    () =>
      excludedUsersText
        .split(/[\r\n,]+/)
        .map((v) => v.trim())
        .filter(Boolean),
    [excludedUsersText]
  );

  const filteredComments = React.useMemo(() => {
    const kw = requiredKeyword.trim().toLowerCase();
    const blocked = new Set(
      excludedUsersList.map((b) => b.toLowerCase().replace(/^@/, ""))
    );

    const matched: GiveawayComment[] = [];
    for (const c of comments) {
      const key = c.username.toLowerCase().replace(/^@/, "");
      if (!key || blocked.has(key)) continue;
      if (kw && !c.commentText.toLowerCase().includes(kw)) continue;
      if (minMentions > 0) {
        const mentions = c.commentText.match(/(?:^|\s)@[a-zA-Z0-9._]{2,}/g);
        if ((mentions ? mentions.length : 0) < minMentions) continue;
      }
      matched.push(c);
    }

    let minCountFiltered = matched;
    if (minComments > 1) {
      const counts = new Map<string, number>();
      for (const c of matched) {
        const key =
          c.platformAccountId ||
          c.username.toLowerCase().replace(/^@/, "");
        counts.set(key, (counts.get(key) || 0) + 1);
      }
      minCountFiltered = matched.filter((c) => {
        const key =
          c.platformAccountId ||
          c.username.toLowerCase().replace(/^@/, "");
        return (counts.get(key) || 0) >= minComments;
      });
    }

    const seen = new Set<string>();
    const list: GiveawayComment[] = [];
    for (const c of minCountFiltered) {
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
  }, [
    comments,
    requiredKeyword,
    minMentions,
    minComments,
    excludedUsersList,
    deduplicateUsers,
    searchQuery,
  ]);

  const handleFetchByLink = React.useCallback(
    async (
      appendCursor?: string,
      overrideMediaId?: string,
      options?: { autoOpenModal?: boolean }
    ) => {
      const isMore = Boolean(appendCursor);
      if (isMore) setLoadingMore(true);
      else {
        setFetching(true);
        setNextCursor(null);
        setDrawResult(null);
        setApiNotice(null);
        setPagesLoaded(0);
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
            includeReplies,
            maxPages: 5,
            after: appendCursor,
          }),
        });
        const data = await res.json();

        if (data.tokenExpired) {
          setIgConnected(false);
          setIgUsername(null);
          setMediaList([]);
          setApiNotice(data.error);
          toast({
            title: "Instagram token expired",
            description: data.error,
            type: "error",
          });
          return;
        }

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
            : "Live Instagram OAuth is not configured on this server yet (META_APP_ID & META_APP_SECRET are missing). Paste a Meta Graph API Access Token or use the Public 2-Section / CSV Import opened below.";
          setApiNotice(noticeMsg);
          if (!data.needsOAuth) {
            setShowPasteBox(true);
          }
          toast({
            title: data.needsOAuth
              ? "Connect Instagram account"
              : "Meta API credentials needed",
            description: noticeMsg,
            type: "info",
          });
          return;
        }

        const incoming = (data.comments || []) as GiveawayComment[];
        setComments((prev) => (isMore ? [...prev, ...incoming] : incoming));
        setNextCursor(data.nextCursor || null);
        setPagesLoaded((prev) =>
          isMore ? prev + Number(data.pagesFetched || 1) : Number(data.pagesFetched || 1)
        );
        if (typeof data.commentsCountStat === "number") {
          setTotalStatCount(data.commentsCountStat);
        }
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
        if (!isMore && incoming.length > 0 && options?.autoOpenModal !== false) {
          setFlowOpen(true);
        }
        toast({
          title: isMore ? "Loaded more comments" : "Comments imported",
          description: `${incoming.length} comments fetched from Instagram.`,
          type: "success",
        });
      } finally {
        setFetching(false);
        setLoadingMore(false);
      }
    },
    [postUrl, selectedMediaId, manualAccessToken, graphHost, includeReplies, toast]
  );

  // Automatic fetch when URL is entered and IG OAuth or Token is active
  React.useEffect(() => {
    if (!parsedShortcode || (!igConnected && !manualAccessToken.trim())) return;
    const sig = `${parsedShortcode}:${includeReplies}:${Boolean(manualAccessToken.trim())}`;
    if (lastAutoFetchedRef.current === sig) return;

    const timer = setTimeout(() => {
      lastAutoFetchedRef.current = sig;
      void handleFetchByLink(undefined, undefined, { autoOpenModal: false });
    }, 600);
    return () => clearTimeout(timer);
  }, [parsedShortcode, igConnected, manualAccessToken, includeReplies, handleFetchByLink]);

  const handleFetchAllRemaining = async () => {
    let cursor = nextCursor;
    if (!cursor) return;
    setFetchingAll(true);
    try {
      let rounds = 0;
      while (cursor && rounds < 6) {
        const res: Response = await fetch("/api/giveaways/instagram/comments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: selectedMediaId ? undefined : postUrl,
            mediaId: selectedMediaId || undefined,
            accessToken: manualAccessToken.trim() || undefined,
            graphHost,
            includeReplies,
            maxPages: 10,
            after: cursor,
          }),
        });
        const data: {
          comments?: GiveawayComment[];
          pagesFetched?: number;
          nextCursor?: string | null;
        } = await res.json();
        if (!res.ok || !Array.isArray(data.comments)) break;
        const incoming = data.comments as GiveawayComment[];
        setComments((prev) => [...prev, ...incoming]);
        setPagesLoaded((p) => p + Number(data.pagesFetched || 1));
        cursor = data.nextCursor || null;
        setNextCursor(cursor);
        rounds += 1;
      }
      toast({
        title: "Pagination fetch complete",
        description: cursor
          ? "Loaded more pages. Click Fetch All Remaining to continue."
          : "All available Instagram comments imported.",
        type: "success",
      });
    } finally {
      setFetchingAll(false);
    }
  };

  const handleDisconnect = async () => {
    await fetch("/api/giveaways/instagram/media", { method: "DELETE" });
    setIgConnected(false);
    setIgUsername(null);
    setMediaList([]);
    toast({ title: "Instagram disconnected", type: "info" });
  };

  const handleConnectWithToken = async () => {
    const token = manualAccessToken.trim();
    if (!token) return;
    setConnectingToken(true);
    try {
      const res = await fetch("/api/giveaways/instagram/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken: token }),
      });
      const data = await res.json();
      if (!res.ok || !data.connected) {
        toast({
          title: "Token verification failed",
          description: data.error || "Invalid Instagram/Meta Graph API token.",
          type: "error",
        });
        return;
      }
      setIgConnected(true);
      if (data.graphHost === "instagram" || data.graphHost === "facebook") {
        setGraphHost(data.graphHost);
      }
      if (data.igUsername) setIgUsername(data.igUsername);
      setMediaList(data.media || []);
      setShowTokenBox(false);
      setApiNotice(null);
      toast({
        title: `Connected ${data.igUsername || "Instagram Professional"}`,
        description: `Loaded ${(data.media || []).length} recent posts/reels from your account.`,
        type: "success",
      });
    } finally {
      setConnectingToken(false);
    }
  };

  const handleApplyTwoSections = () => {
    const imported = parseTwoSectionColumns(
      sectionUsernames,
      sectionComments,
      postUrl
    );
    if (imported.length === 0) {
      toast({
        title: "Add usernames first",
        description: "Enter at least one Instagram username in Section 1.",
        type: "error",
      });
      return;
    }
    setComments(imported);
    setDataSource("csv_import");
    setShowPasteBox(false);
    setDrawResult(null);
    setApiNotice(null);
    toast({
      title: "2-Section entries loaded",
      description: `Loaded ${imported.length} Username + Comment rows.`,
      type: "success",
    });
  };

  const handleDownloadTwoColumnCsv = () => {
    const rowsFromSections = parseTwoSectionColumns(
      sectionUsernames,
      sectionComments,
      postUrl
    );
    const sourceRows =
      rowsFromSections.length > 0 ? rowsFromSections : comments;
    if (sourceRows.length === 0) {
      // Download a clean 2-column template when empty
      triggerCsvDownload(
        "instagram-giveaway-template.csv",
        ["username", "comment"],
        [
          ["@example_user1", "Count me in! #giveaway"],
          ["@example_user2", "Good luck @friend"],
        ]
      );
      toast({
        title: "2-Column CSV template downloaded",
        description: "Fill username & comment columns in Excel/Sheets and upload back.",
        type: "info",
      });
      return;
    }
    triggerCsvDownload(
      `instagram-comments-${Date.now()}.csv`,
      ["username", "comment"],
      sourceRows.map((c) => [c.username, c.commentText])
    );
    toast({
      title: "2-Column CSV exported",
      description: `Exported ${sourceRows.length} rows with username & comment columns.`,
      type: "success",
    });
  };

  const handleApplyPaste = () => {
    const imported = parseInstagramBulkImport(pasteInput, postUrl);
    if (imported.length === 0) {
      toast({
        title: "No entries detected",
        description: "Paste `@username, comment` lines or copy-pasted Instagram comments, or upload a CSV/TXT file.",
        type: "error",
      });
      return;
    }
    setComments(imported);
    setDataSource("csv_import");
    setShowPasteBox(false);
    setDrawResult(null);
    setApiNotice(null);
    toast({
      title: "Entries imported",
      description: `Loaded ${imported.length} participants ready for unbiased draw.`,
      type: "success",
    });
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setPasteInput(content);
      const imported = parseInstagramBulkImport(content, postUrl);
      if (imported.length === 0) {
        toast({
          title: "File had no recognizable rows",
          description: "Upload a .csv or .txt file containing @usernames and comments.",
          type: "error",
        });
        return;
      }
      setComments(imported);
      setDataSource("csv_import");
      setShowPasteBox(false);
      setDrawResult(null);
      setApiNotice(null);
      toast({
        title: `Imported ${file.name}`,
        description: `Loaded ${imported.length} participants.`,
        type: "success",
      });
    } finally {
      e.target.value = "";
    }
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
            minMentions,
            minComments,
            blockList: excludedUsersList,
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

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1F2633] bg-[#12161F] p-3">
        <div
          role="tablist"
          aria-label="Instagram Picker Mode"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === "connected"}
            onClick={() => setWorkspaceMode("connected")}
            className={`font-ui inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              workspaceMode === "connected"
                ? "bg-[#4F46E5] text-white shadow-[0_6px_18px_-6px_rgba(79,70,229,0.5)]"
                : "border border-[#263044] bg-[#10141D] text-[#9CA3AF] hover:text-[#F4F6FB]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Live IG Picker (Connected)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === "official"}
            onClick={() => setWorkspaceMode("official")}
            className={`font-ui inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              workspaceMode === "official"
                ? "bg-[#4F46E5] text-white shadow-[0_6px_18px_-6px_rgba(79,70,229,0.5)]"
                : "border border-[#263044] bg-[#10141D] text-[#9CA3AF] hover:text-[#F4F6FB]"
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            Official Meta OAuth Picker
          </button>
        </div>

        <a
          href={externalIgUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-ui inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#0B0E14] transition-colors hover:bg-[#D97706]"
        >
          Open in New Tab
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {workspaceMode === "connected" ? (
        <Card className="overflow-hidden border-[#1F2633] bg-[#12161F]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2633] bg-[#10141D] px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#9CA3AF]">
              <Badge variant="success">
                <CheckCircle2 className="h-3 w-3" />
                Connected
              </Badge>
              <a
                href={externalIgUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] text-[#0EA5E9] underline-offset-2 hover:underline"
              >
                {externalIgUrl}
              </a>
              <span>
                · Frame load na ho toh{" "}
                <strong className="text-[#F4F6FB]">Open in New Tab</strong>{" "}
                use karein.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEmbedReloadKey((k) => k + 1)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reload
              </Button>
            </div>
          </div>
          <iframe
            key={embedReloadKey}
            src={externalIgUrl}
            title="LuckyArena Connected Instagram Comment Picker"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="clipboard-write"
            className="h-[780px] w-full border-0 bg-[#0B0E14]"
          />
        </Card>
      ) : (
        <>
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Post Link & Details */}
        <Card className="p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display flex items-center gap-2 text-base font-semibold text-[#F5F5FF]">
              <InstagramIcon className="h-4.5 w-4.5 text-pink-400" />
              Post or Reel Link
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              {igConnected ? (
                <Badge variant="success">
                  <CheckCircle2 className="h-3 w-3" />
                  OAuth Connected
                </Badge>
              ) : metaConfigured ? (
                <Badge variant="primary">OAuth Ready</Badge>
              ) : (
                <Badge variant="warning">
                  <XCircle className="h-3 w-3" />
                  Meta App Needed
                </Badge>
              )}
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
                  placeholder="https://www.instagram.com/p/... or /reel/... or /share/..."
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
                      CSV Fallback
                    </button>
                  </div>
                </div>
              </div>
            )}

            {(fetching || fetchingAll || comments.length > 0) && (
              <div className="rounded-xl border border-[#302D55] bg-[#100F26] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#F5F5FF]">
                    {fetching
                      ? "Fetching Instagram comments via Meta Graph API..."
                      : fetchingAll
                        ? `Loading all comment pages (${pagesLoaded})...`
                        : `Imported ${comments.length.toLocaleString()}${totalStatCount ? ` / ~${totalStatCount.toLocaleString()}` : ""
                        } comments (${pagesLoaded} page${pagesLoaded === 1 ? "" : "s"})`}
                  </span>
                  <span className="tabular-nums text-[#A78BFA]">
                    {filteredComments.length.toLocaleString()} eligible
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#171632]">
                  <div
                    className={`h-full rounded-full bg-[#8B5CF6] transition-all duration-300 ${fetching || fetchingAll ? "animate-pulse" : ""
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
              <div className="min-w-[180px]">
                <ToggleSwitch
                  id="ig-replies"
                  label="Include Replies"
                  checked={includeReplies}
                  onChange={setIncludeReplies}
                />
              </div>
              <button
                type="button"
                onClick={() => setShowTokenBox((v) => !v)}
                className="font-medium text-[#A78BFA] hover:text-[#F5F5FF]"
              >
                {showTokenBox ? "Hide Meta token" : "Use Meta Access Token"}
              </button>
              <span className="text-[#302D55]">•</span>
              <button
                type="button"
                onClick={() => setShowPasteBox((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-pink-500/40 bg-pink-500/10 px-2.5 py-1 font-semibold text-pink-200 hover:border-pink-400"
              >
                <Upload className="h-3.5 w-3.5" />
                {showPasteBox ? "Hide Public Import" : "Public CSV / Paste Import (No Login)"}
              </button>
              <span className="ml-auto flex flex-wrap items-center gap-2 text-[#A5A4C4]">
                {nextCursor && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={loadingMore || fetchingAll}
                      onClick={() => handleFetchByLink(nextCursor)}
                    >
                      {loadingMore ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      Load More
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
                    variant="primary"
                    onClick={handleConnectWithToken}
                    disabled={connectingToken || fetching || !manualAccessToken.trim()}
                    className="shrink-0"
                  >
                    {connectingToken ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    Connect Account
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleFetchByLink()}
                    disabled={fetching || connectingToken || !manualAccessToken.trim() || !parsedShortcode}
                    className="shrink-0"
                  >
                    {fetching ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    Fetch Post
                  </Button>
                </div>
                <p className="text-[11px] text-[#A5A4C4]">
                  Supports both Facebook Login (linked Page) and Instagram Login Graph API tokens for posts owned by your connected Professional account.
                </p>
              </div>
            )}

            {showPasteBox && (
              <div className="space-y-3 rounded-xl border border-pink-500/35 bg-[#100F26] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setImportMode("two_section")}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        importMode === "two_section"
                          ? "border-pink-400 bg-pink-500/20 text-[#F5F5FF]"
                          : "border-[#302D55] bg-[#171632] text-[#A5A4C4] hover:border-pink-400/50"
                      }`}
                    >
                      2-Section (Username | Comment)
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportMode("raw")}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        importMode === "raw"
                          ? "border-pink-400 bg-pink-500/20 text-[#F5F5FF]"
                          : "border-[#302D55] bg-[#171632] text-[#A5A4C4] hover:border-pink-400/50"
                      }`}
                    >
                      Raw Copy-Paste / CSV Text
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleDownloadTwoColumnCsv}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download 2-Col CSV
                    </Button>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#302D55] bg-[#171632] px-3 py-1.5 text-xs font-medium text-[#22D3EE] hover:border-[#22D3EE]">
                      <Upload className="h-3.5 w-3.5" />
                      Upload .CSV / .TXT
                      <input
                        type="file"
                        accept=".csv,.txt,text/csv,text/plain"
                        onChange={handleUploadFile}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {importMode === "two_section" ? (
                  <div className="space-y-3">
                    <p className="text-[11px] text-[#A5A4C4]">
                      Enter participants in two clean sections (Line 1 matches Line 1), then apply directly or export a clean 2-column{" "}
                      <code className="text-[#A78BFA]">username,comment</code> CSV file.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="ig-sec-users"
                          className="mb-1 block text-xs font-semibold text-[#22D3EE]"
                        >
                          Section 1: Username (one per line)
                        </label>
                        <Textarea
                          id="ig-sec-users"
                          rows={5}
                          value={sectionUsernames}
                          onChange={(e) => setSectionUsernames(e.target.value)}
                          placeholder={"@creator_fan\n@gamer_two\n@pro_player"}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="ig-sec-comments"
                          className="mb-1 block text-xs font-semibold text-pink-300"
                        >
                          Section 2: Comment (matching line)
                        </label>
                        <Textarea
                          id="ig-sec-comments"
                          rows={5}
                          value={sectionComments}
                          onChange={(e) => setSectionComments(e.target.value)}
                          placeholder={"Entering #giveaway\nGood luck @friend\nCount me in!"}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" onClick={handleApplyTwoSections}>
                        Apply 2-Section Entries
                      </Button>
                      <a
                        href="/giveaways/campaigns"
                        className="inline-flex h-9 items-center rounded-lg border border-[#302D55] bg-[#171632] px-3 text-xs font-medium text-[#A5A4C4] hover:border-[#8B5CF6] hover:text-[#F5F5FF]"
                      >
                        Or Create Public Giveaway Link (/giveaways/campaigns)
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-[11px] text-[#A5A4C4]">
                      Works for any public post or personal account without Meta App approval: accepts{" "}
                      <code className="text-[#A78BFA]">@username, comment</code> CSV lines or copy-pasted Instagram comment blocks directly from desktop.
                    </p>
                    <Textarea
                      id="ig-paste"
                      rows={5}
                      value={pasteInput}
                      onChange={(e) => setPasteInput(e.target.value)}
                      placeholder={"@creator_fan, Entering! #giveaway\n@gamer_two, Good luck @friend\n\nOr paste raw Instagram web comments directly here"}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" onClick={handleApplyPaste}>
                        Apply Entries
                      </Button>
                      <a
                        href="/giveaways/campaigns"
                        className="inline-flex h-9 items-center rounded-lg border border-[#302D55] bg-[#171632] px-3 text-xs font-medium text-[#A5A4C4] hover:border-[#8B5CF6] hover:text-[#F5F5FF]"
                      >
                        Or Create Public Giveaway Link (/giveaways/campaigns)
                      </a>
                    </div>
                  </div>
                )}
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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ig-cnt"
                  className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                >
                  Winners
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
              <div>
                <label
                  htmlFor="ig-min-mentions"
                  className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
                >
                  Min @Mentions
                </label>
                <Select
                  id="ig-min-mentions"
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
                htmlFor="ig-min-comments"
                className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
              >
                Min Comments per User
              </label>
              <Select
                id="ig-min-comments"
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
                htmlFor="ig-exclude-users"
                className="mb-1.5 block text-xs font-medium text-[#A5A4C4]"
              >
                Exclude Usernames (Optional)
              </label>
              <Input
                id="ig-exclude-users"
                value={excludedUsersText}
                onChange={(e) => setExcludedUsersText(e.target.value)}
                placeholder="@spam_account, @bot_user"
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
          <div className="flex flex-wrap items-center gap-2">
            {filteredComments.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  triggerCsvDownload(
                    `instagram-participants-${parsedShortcode || "export"}.csv`,
                    ["Username", "Comment", "Timestamp", "CommentID", "ProfileURL", "PostURL"],
                    filteredComments.map((c) => [
                      c.username,
                      c.commentText,
                      c.commentedAt,
                      c.externalCommentId || c.id,
                      c.profileUrl || "",
                      c.directCommentUrl || "",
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
                aria-label="Filter loaded Instagram comments"
                placeholder="Search username or comment..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="mt-4">
          {filteredComments.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title={fetching ? "Importing Comments..." : "No comments loaded yet"}
              description="Connect your Instagram Professional account (or provide a Meta Graph API token) and enter a post or reel URL above."
            />
          ) : (
            <div className="max-h-96 overflow-y-auto rounded-xl border border-[#302D55]">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="sticky top-0 border-b border-[#302D55] bg-[#171632] text-xs text-[#A5A4C4] uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Account
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Comment
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Time
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Profile / Link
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
                              Post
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
                              Profile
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
        </>
      )}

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
        initialMinMentions={minMentions}
        initialMinComments={minComments}
        initialExcludedUsers={excludedUsersList}
        initialDeduplicate={deduplicateUsers}
        initialExcludePrevious={excludePreviousWinners}
        onDrawCompleted={(d) => setDrawResult(d)}
      />
    </AppShell>
  );
}
