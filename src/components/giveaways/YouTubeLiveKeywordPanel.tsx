"use client";

import React from "react";
import {
  Hash,
  Loader2,
  Radio,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Textarea,
  ToggleSwitch,
} from "@/components/ui/primitives";
import { WinnerCertificateCard } from "./WinnerCertificateCard";
import { GiveawayFlowModal } from "./GiveawayFlowModal";
import { parseInstagramBulkImport } from "@/lib/instagram-import";
import { useToast } from "@/components/ui/toast";
import { extractYouTubeVideoId } from "@/lib/utils";
import type { GiveawayComment, GiveawayDrawLog } from "@/lib/types";

export function YouTubeLiveKeywordPanel({
  initialUrl = "",
}: {
  initialUrl?: string;
}) {
  const { toast } = useToast();
  const [liveUrl, setLiveUrl] = React.useState(initialUrl);
  const [liveKeyword, setLiveKeyword] = React.useState("#WIN");
  const [giveawayTitle, setGiveawayTitle] = React.useState(
    "YouTube Live Keyword Giveaway"
  );
  const [prizeTitle, setPrizeTitle] = React.useState("Live Stream Winner Drop");
  const [winnerCount, setWinnerCount] = React.useState(1);
  const [deduplicateUsers, setDeduplicateUsers] = React.useState(true);
  const [autoPoll, setAutoPoll] = React.useState(false);

  const [connecting, setConnecting] = React.useState(false);
  const [liveChatId, setLiveChatId] = React.useState<string | null>(null);
  const [nextPageToken, setNextPageToken] = React.useState<string | null>(null);
  const [streamInfo, setStreamInfo] = React.useState<{
    title?: string;
    channelTitle?: string;
    thumbnail?: string;
    channelId?: string;
  }>({});
  const [statusNotice, setStatusNotice] = React.useState<string | null>(null);
  const [chatMessages, setChatMessages] = React.useState<GiveawayComment[]>([]);
  const [showManualChat, setShowManualChat] = React.useState(false);
  const [manualChatText, setManualChatText] = React.useState("");
  const [liveDisplayLimit, setLiveDisplayLimit] = React.useState<25 | 50 | "all">("all");

  const [flowOpen, setFlowOpen] = React.useState(false);
  const [drawing, setDrawing] = React.useState(false);
  const [drawResult, setDrawResult] = React.useState<GiveawayDrawLog | null>(null);

  const parsedId = extractYouTubeVideoId(liveUrl);

  const pollOnce = React.useCallback(
    async (opts?: { reset?: boolean }) => {
      if (!parsedId && !liveChatId) return;
      if (opts?.reset) setConnecting(true);

      try {
        const res = await fetch("/api/giveaways/youtube/live", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: liveUrl,
            liveChatId: opts?.reset ? undefined : liveChatId || undefined,
            pageToken: opts?.reset ? undefined : nextPageToken || undefined,
          }),
        });
        const data = await res.json();

        if (!res.ok) {
          setStatusNotice(data.error || "Unable to connect to live stream.");
          setAutoPoll(false);
          toast({
            title: "Live stream lookup failed",
            description: data.error,
            type: "error",
          });
          return;
        }

        if (data.isLive === false || data.configured === false) {
          setStatusNotice(
            data.message || "Stream is not currently live on YouTube."
          );
          setAutoPoll(false);
          if (data.videoTitle || data.videoThumbnail) {
            setStreamInfo({
              title: data.videoTitle,
              channelTitle: data.channelTitle,
              thumbnail: data.videoThumbnail,
              channelId: data.channelId,
            });
          }
          setShowManualChat(true);
          return;
        }

        setStatusNotice(null);
        setLiveChatId(data.liveChatId || null);
        setNextPageToken(data.nextPageToken || null);
        if (data.videoTitle || data.videoThumbnail) {
          setStreamInfo({
            title: data.videoTitle,
            channelTitle: data.channelTitle,
            thumbnail: data.videoThumbnail,
            channelId: data.channelId,
          });
          if (opts?.reset && data.videoTitle) {
            setGiveawayTitle(data.videoTitle.slice(0, 64));
          }
        }

        const incoming = (data.comments || []) as GiveawayComment[];
        setChatMessages((prev) => {
          const seenIds = new Set(prev.map((m) => m.id));
          const merged = [...prev];
          for (const item of incoming) {
            if (!seenIds.has(item.id)) {
              seenIds.add(item.id);
              merged.unshift(item);
            }
          }
          return merged.slice(0, 1500);
        });

        if (opts?.reset) {
          toast({
            title: "Live chat connected!",
            description: `Loaded ${incoming.length} live messages. Auto-poll can run in real time.`,
            type: "success",
          });
        }
      } finally {
        if (opts?.reset) setConnecting(false);
      }
    },
    [parsedId, liveUrl, liveChatId, nextPageToken, toast]
  );

  React.useEffect(() => {
    if (!autoPoll || !liveChatId) return;
    const timer = setInterval(() => {
      void pollOnce({ reset: false });
    }, 4500);
    return () => clearInterval(timer);
  }, [autoPoll, liveChatId, pollOnce]);

  const keywordMatchedEntries = React.useMemo(() => {
    const kw = liveKeyword.trim().toLowerCase();
    const matched = kw
      ? chatMessages.filter((m) => m.commentText.toLowerCase().includes(kw))
      : chatMessages;

    if (!deduplicateUsers) return matched;
    const seen = new Set<string>();
    const unique: GiveawayComment[] = [];
    for (const item of matched) {
      const key =
        item.authorChannelId ||
        item.platformAccountId ||
        item.username.toLowerCase().replace(/^@/, "");
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push(item);
    }
    return unique;
  }, [chatMessages, liveKeyword, deduplicateUsers]);

  const handleApplyManualChat = () => {
    const parsed = parseInstagramBulkImport(manualChatText);
    if (parsed.length === 0) return;
    setChatMessages((prev) => [...parsed, ...prev]);
    setManualChatText("");
    toast({
      title: "Live chat entries imported",
      description: `Added ${parsed.length} participants to the live keyword pool.`,
      type: "success",
    });
  };

  const handleQuickLiveDraw = async () => {
    if (keywordMatchedEntries.length === 0) {
      toast({
        title: "No keyword matches yet",
        description: `Wait for live viewers to type "${liveKeyword || "a message"}" or adjust your keyword.`,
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
          giveawayTitle,
          prizeTitle,
          platform: "youtube",
          sourceUrl: liveUrl || undefined,
          hostUsername: streamInfo.channelTitle
            ? `@${streamInfo.channelTitle}`
            : "@YouTubeLiveHost",
          hostChannelId: streamInfo.channelId,
          thumbnailUrl: streamInfo.thumbnail,
          participants: keywordMatchedEntries,
          winnerCount,
          deduplicateUsers,
          requiredKeyword: liveKeyword,
          excludePreviousWinners: false,
          dataSource: liveChatId ? "official_api" : "manual_entry",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Live draw failed", description: data.error, type: "error" });
        return;
      }
      setDrawResult(data.draw);
      toast({
        title: "Live Keyword Winner Selected!",
        description: `${data.draw.winners.map((w: { username: string }) => w.username).join(", ")} won!`,
        type: "success",
      });
    } finally {
      setDrawing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Live Stream Setup & Keyword Config */}
        <Card className="border-[#232D4B] bg-[#111827] p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F8FAFC]">
              <Radio
                className={`h-5 w-5 ${
                  liveChatId ? "animate-pulse text-[#FF3CAC]" : "text-[#00E5FF]"
                }`}
              />
              Live Stream Chat &amp; Keyword Winner Picker
            </h2>
            {liveChatId ? (
              <Badge variant="success">Live Chat Connected</Badge>
            ) : (
              <Badge variant="primary">Real-Time Keyword Filter</Badge>
            )}
          </div>

          <p className="mt-1.5 text-xs text-[#A5AEC8]">
            Paste an active YouTube Live Stream link, set a secret keyword (e.g.{" "}
            <code className="text-[#00E5FF]">#WIN</code> or{" "}
            <code className="text-[#FF3CAC]">!lucky</code>), and pick winners directly from live chatters.
          </p>

          <div className="mt-4 space-y-4">
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Input
                aria-label="YouTube Live Stream URL"
                value={liveUrl}
                onChange={(e) => {
                  setLiveUrl(e.target.value);
                  setLiveChatId(null);
                  setNextPageToken(null);
                }}
                placeholder="https://www.youtube.com/live/... or watch?v=..."
              />
              <Button
                onClick={() => void pollOnce({ reset: true })}
                disabled={connecting || !parsedId}
                className="shrink-0"
              >
                {connecting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Radio className="h-4 w-4" />
                )}
                Connect Live Chat
              </Button>
            </div>

            {statusNotice && (
              <div className="rounded-xl border border-[#FF3CAC]/40 bg-[#080A12] px-4 py-3 text-xs text-[#A5AEC8]">
                <p className="font-semibold text-[#F8FAFC]">{statusNotice}</p>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="live-kw" className="mb-1 block text-xs text-[#A5AEC8]">
                  Live Chat Keyword (Optional)
                </label>
                <div className="relative">
                  <Hash className="pointer-events-none absolute top-3 left-3 h-3.5 w-3.5 text-[#00E5FF]" />
                  <Input
                    id="live-kw"
                    value={liveKeyword}
                    onChange={(e) => setLiveKeyword(e.target.value)}
                    placeholder="#WIN"
                    className="pl-8"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="live-title" className="mb-1 block text-xs text-[#A5AEC8]">
                  Giveaway Title
                </label>
                <Input
                  id="live-title"
                  value={giveawayTitle}
                  onChange={(e) => setGiveawayTitle(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="live-prize" className="mb-1 block text-xs text-[#A5AEC8]">
                  Prize
                </label>
                <Input
                  id="live-prize"
                  value={prizeTitle}
                  onChange={(e) => setPrizeTitle(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[#232D4B] pt-4 text-xs">
              <ToggleSwitch
                id="live-autopoll"
                label="Auto-Poll Live Chat (4.5s)"
                checked={autoPoll}
                onChange={setAutoPoll}
              />
              {liveChatId && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void pollOnce({ reset: false })}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Poll Now
                </Button>
              )}
              <button
                type="button"
                onClick={() => setShowManualChat((v) => !v)}
                className="font-semibold text-[#00E5FF] hover:underline"
              >
                {showManualChat ? "Hide Live Chat Paste" : "Paste / Import Live Chat"}
              </button>
              <button
                type="button"
                onClick={() => setChatMessages([])}
                className="ml-auto inline-flex items-center gap-1 text-[#A5AEC8] hover:text-red-300"
              >
                <RotateCcw className="h-3 w-3" />
                Clear Pool
              </button>
            </div>

            {showManualChat && (
              <div className="space-y-2.5 rounded-xl border border-[#232D4B] bg-[#080A12] p-4">
                <Textarea
                  rows={3}
                  value={manualChatText}
                  onChange={(e) => setManualChatText(e.target.value)}
                  placeholder={"@ViewerOne, #WIN lets go!\n@ViewerTwo, #WIN count me in"}
                />
                <Button size="sm" onClick={handleApplyManualChat}>
                  Add Live Chat Entries
                </Button>
              </div>
            )}
          </div>
        </Card>

        {/* Right: Keyword Pool & Draw Controls */}
        <Card className="flex flex-col justify-between border-[#232D4B] bg-[#111827] p-6">
          <div className="space-y-4">
            <h3 className="font-display text-base font-bold text-[#F8FAFC]">
              Keyword Eligible Pool
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[#232D4B] bg-[#080A12] p-3">
                <p className="text-[11px] text-[#A5AEC8]">Live Messages</p>
                <p className="font-display mt-1 text-2xl font-bold tabular-nums text-[#F8FAFC]">
                  {chatMessages.length}
                </p>
              </div>
              <div className="rounded-xl border border-[#00E5FF]/40 bg-[#080A12] p-3">
                <p className="text-[11px] text-[#00E5FF]">Matched Keyword</p>
                <p className="font-display mt-1 text-2xl font-bold tabular-nums text-[#00E5FF]">
                  {keywordMatchedEntries.length}
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="live-wincnt" className="mb-1 block text-xs text-[#A5AEC8]">
                Winners
              </label>
              <Input
                id="live-wincnt"
                type="number"
                min={1}
                max={25}
                value={winnerCount}
                onChange={(e) => setWinnerCount(Number(e.target.value || 1))}
              />
            </div>

            <ToggleSwitch
              id="live-dedup"
              label="Unique chatters only"
              description="One entry per YouTube channel"
              checked={deduplicateUsers}
              onChange={setDeduplicateUsers}
            />
          </div>

          <div className="mt-6 space-y-2">
            <Button
              size="lg"
              onClick={() => setFlowOpen(true)}
              disabled={keywordMatchedEntries.length === 0}
              className="w-full"
            >
              <Sparkles className="h-4 w-4" />
              Open 6-Mode Winner Studio ({keywordMatchedEntries.length})
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleQuickLiveDraw}
              disabled={drawing || keywordMatchedEntries.length === 0}
              className="w-full"
            >
              {drawing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trophy className="h-3.5 w-3.5 text-[#FF3CAC]" />
              )}
              Quick Live Keyword Winner
            </Button>
          </div>
        </Card>
      </div>

      {drawResult && (
        <WinnerCertificateCard
          draw={drawResult}
          triggerConfetti
          backHref="/giveaways/youtube"
        />
      )}

      {/* Live Keyword Matched Feed */}
      <Card className="border-[#232D4B] bg-[#111827] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display flex items-center gap-2 text-base font-bold text-[#F8FAFC]">
            <Users className="h-4 w-4 text-[#00E5FF]" />
            Keyword-Matched Live Chatters ({keywordMatchedEntries.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            {([25, 50, "all"] as const).map((lim) => (
              <button
                key={String(lim)}
                type="button"
                onClick={() => setLiveDisplayLimit(lim)}
                className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                  liveDisplayLimit === lim
                    ? "border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]"
                    : "border-[#232D4B] bg-[#080A12] text-[#A5AEC8]"
                }`}
              >
                {lim === "all" ? `All (${keywordMatchedEntries.length})` : `Top ${lim}`}
              </button>
            ))}
            {liveKeyword.trim() && (
              <Badge variant="primary">Filter: {liveKeyword.trim()}</Badge>
            )}
          </div>
        </div>
        {keywordMatchedEntries.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={<Radio className="h-5 w-5" />}
              title="Waiting for live keyword entries"
              description="Connect a live YouTube stream above or paste live chat lines to collect participants matching your keyword."
            />
          </div>
        ) : (
          <div className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
            {(liveDisplayLimit === "all"
              ? keywordMatchedEntries
              : keywordMatchedEntries.slice(0, liveDisplayLimit)
            ).map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#232D4B] bg-[#080A12] px-4 py-2.5 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {m.avatarUrl ? (
                    <img
                      src={m.avatarUrl}
                      alt={m.username}
                      className="h-7 w-7 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#8B5CF6] text-[10px] font-bold text-white">
                      {m.username.replace("@", "").slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#F8FAFC]">
                      {m.username}
                    </p>
                    <p className="truncate text-[#A5AEC8]">{m.commentText}</p>
                  </div>
                </div>
                <Badge variant="success">Matched</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

      <GiveawayFlowModal
        open={flowOpen}
        onClose={() => setFlowOpen(false)}
        platform="youtube"
        giveawayTitle={giveawayTitle}
        prizeTitle={prizeTitle}
        sourceUrl={liveUrl || undefined}
        hostUsername={
          streamInfo.channelTitle
            ? `@${streamInfo.channelTitle}`
            : "@YouTubeLiveHost"
        }
        hostChannelId={streamInfo.channelId}
        thumbnailUrl={streamInfo.thumbnail}
        comments={keywordMatchedEntries}
        dataSource={liveChatId ? "official_api" : "manual_entry"}
        initialWinnerCount={winnerCount}
        initialKeyword={liveKeyword}
        initialDeduplicate={deduplicateUsers}
        onDrawCompleted={(d) => setDrawResult(d)}
      />
    </div>
  );
}
