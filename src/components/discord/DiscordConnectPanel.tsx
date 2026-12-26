"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  Send,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface DiscordStatusData {
  oauthConfigured: boolean;
  botConfigured: boolean;
  webhookConfigured: boolean;
  guildIdConfigured: boolean;
  inviteUrl: string | null;
  connectedProfile: {
    id: string;
    username: string;
    globalName?: string;
    avatarUrl?: string;
    guildIds?: Array<{ id: string; name: string }>;
  } | null;
  liveGuildStats: {
    id: string;
    name: string;
    approximateMemberCount?: number;
    approximatePresenceCount?: number;
    iconUrl?: string;
  } | null;
  guildError?: string | null;
}

export function DiscordConnectPanel({
  returnTo = "/community",
  compact = false,
}: {
  returnTo?: string;
  compact?: boolean;
}) {
  const { toast } = useToast();
  const router = useRouter();
  const [status, setStatus] = React.useState<DiscordStatusData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [guildId, setGuildId] = React.useState("");
  const [roleId, setRoleId] = React.useState("");
  const [verifying, setVerifying] = React.useState(false);
  const [verifyMessage, setVerifyMessage] = React.useState<string | null>(null);

  const [webhookUrl, setWebhookUrl] = React.useState("");
  const [announceTitle, setAnnounceTitle] = React.useState(
    "LuckyArena Live Giveaway & Tournament Alert"
  );
  const [announceMsg, setAnnounceMsg] = React.useState("");
  const [sendingAnnounce, setSendingAnnounce] = React.useState(false);

  const loadStatus = React.useCallback(async () => {
    try {
      const res = await fetch("/api/discord/integration", { cache: "no-store" });
      if (res.ok) {
        const d = (await res.json()) as DiscordStatusData;
        setStatus(d);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleConnectOAuth = () => {
    if (!status?.oauthConfigured) {
      toast({
        title: "Discord OAuth2 credentials needed",
        description:
          "Set DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in .env.local to activate 1-click Discord login.",
        type: "info",
      });
      return;
    }
    router.push(`/api/auth/discord?next=${encodeURIComponent(returnTo)}`);
  };

  const handleDisconnect = async () => {
    await fetch("/api/discord/integration", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "disconnect" }),
    });
    toast({ title: "Discord disconnected", type: "info" });
    void loadStatus();
  };

  const handleVerifyMember = async () => {
    setVerifying(true);
    setVerifyMessage(null);
    try {
      const res = await fetch("/api/discord/integration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_member_role",
          guildId: guildId.trim() || status?.liveGuildStats?.id || undefined,
          requiredRoleId: roleId.trim() || undefined,
        }),
      });
      const data = await res.json();
      const msg = data.message || data.error || "Verification checked.";
      setVerifyMessage(msg);
      toast({
        title: data.verified ? "Discord Member Verified" : "Discord Check",
        description: msg,
        type: data.verified ? "success" : "info",
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleSendWebhook = async () => {
    if (!announceMsg.trim()) return;
    setSendingAnnounce(true);
    try {
      const res = await fetch("/api/discord/integration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_announcement",
          title: announceTitle,
          description: announceMsg,
          webhookUrl: webhookUrl.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.configured === false) {
        toast({
          title: "Announcement not delivered",
          description:
            data.error || "Configure DISCORD_WEBHOOK_URL or paste a valid webhook URL.",
          type: "error",
        });
        return;
      }
      setAnnounceMsg("");
      toast({
        title: "Sent to Discord!",
        description: data.message,
        type: "success",
      });
    } finally {
      setSendingAnnounce(false);
    }
  };

  return (
    <Card className="border-[#232D4B] bg-gradient-to-br from-[#0D111C] via-[#111827] to-[#192238] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-400/45 bg-indigo-500/20 text-indigo-300 shadow-[0_0_24px_-8px_rgba(99,102,241,0.75)]">
            <DiscordIcon className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
              Discord Hub · OAuth2, Bot &amp; Webhooks
            </h2>
            <p className="text-xs text-[#A5AEC8]">
              Connect Discord identity, verify server roles, and broadcast live giveaway/tournament embeds.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={status?.oauthConfigured ? "success" : "warning"}>
            {status?.oauthConfigured ? "OAuth2 Ready" : "OAuth Keys Needed"}
          </Badge>
          <Badge variant={status?.botConfigured ? "success" : "warning"}>
            {status?.botConfigured ? "Bot API Live" : "Bot Token Optional"}
          </Badge>
        </div>
      </div>

      {/* Connected Profile / Community Stats Grid */}
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[#232D4B] bg-[#080A12] p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="font-ui text-xs font-bold tracking-wider text-[#00E5FF] uppercase">
              Discord Identity
            </p>
            {status?.connectedProfile ? (
              <Badge variant="success">
                <CheckCircle2 className="h-3 w-3" />
                Connected
              </Badge>
            ) : (
              <Badge variant="neutral">Not Linked</Badge>
            )}
          </div>

          {loading ? (
            <p className="mt-3 text-xs text-[#A5AEC8]">Loading Discord status...</p>
          ) : status?.connectedProfile ? (
            <div className="mt-3 space-y-3">
              <div className="flex items-center gap-3">
                {status.connectedProfile.avatarUrl && (
                  <img
                    src={status.connectedProfile.avatarUrl}
                    alt={status.connectedProfile.username}
                    className="h-10 w-10 rounded-full border border-[#8B5CF6]/50 object-cover"
                  />
                )}
                <div>
                  <p className="text-sm font-bold text-[#F8FAFC]">
                    @{status.connectedProfile.username}
                  </p>
                  <p className="text-[11px] text-[#A5AEC8]">
                    {status.connectedProfile.guildIds?.length || 0} Discord servers accessible
                  </p>
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={handleDisconnect}>
                <XCircle className="h-3.5 w-3.5" />
                Disconnect Discord
              </Button>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <p className="text-xs text-[#A5AEC8]">
                {status?.oauthConfigured
                  ? "Sign in with Discord OAuth2 to link your username & verify guild roles."
                  : "Add DISCORD_CLIENT_ID & DISCORD_CLIENT_SECRET on server to activate 1-click Discord OAuth2 login."}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={handleConnectOAuth}>
                  <Link2 className="h-3.5 w-3.5" />
                  Connect Discord OAuth2
                </Button>
                {status?.inviteUrl && (
                  <a
                    href={status.inviteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#232D4B] bg-[#111827] px-3 text-xs font-semibold text-[#00E5FF] hover:border-[#00E5FF]"
                  >
                    Join Discord Server
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Server Live Telemetry & Role Verification */}
        <div className="rounded-xl border border-[#232D4B] bg-[#080A12] p-4">
          <p className="font-ui text-xs font-bold tracking-wider text-[#FF3CAC] uppercase">
            Server &amp; Role Verification
          </p>
          {status?.liveGuildStats ? (
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-[#232D4B] bg-[#111827] p-3">
              <div>
                <p className="text-sm font-bold text-[#F8FAFC]">
                  {status.liveGuildStats.name}
                </p>
                <p className="mt-0.5 flex items-center gap-3 text-xs text-[#A5AEC8]">
                  <span className="inline-flex items-center gap-1 text-[#00E5FF]">
                    <Users className="h-3 w-3" />
                    {(status.liveGuildStats.approximateMemberCount ?? 0).toLocaleString()} Members
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    ● {(status.liveGuildStats.approximatePresenceCount ?? 0).toLocaleString()} Online
                  </span>
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-xs text-[#A5AEC8]">
              Check member &amp; role eligibility inside any guild where the LuckyArena Bot is present.
            </p>
          )}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Input
              aria-label="Discord Guild ID"
              placeholder="Guild ID (optional if set)"
              value={guildId}
              onChange={(e) => setGuildId(e.target.value)}
            />
            <Input
              aria-label="Required Role ID"
              placeholder="Required Role ID (optional)"
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={handleVerifyMember} disabled={verifying}>
              {verifying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-[#00E5FF]" />
              )}
              Verify Member &amp; Role
            </Button>
            {verifyMessage && (
              <span className="text-[11px] text-[#00E5FF]">{verifyMessage}</span>
            )}
          </div>
        </div>
      </div>

      {/* Webhook & Live Announcement Broadcaster */}
      {!compact && (
        <div className="mt-4 rounded-xl border border-[#232D4B] bg-[#080A12] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-ui text-xs font-bold tracking-wider text-[#8B5CF6] uppercase">
              Discord Webhook &amp; Giveaway Announcer
            </p>
            <Badge variant={status?.webhookConfigured ? "success" : "neutral"}>
              {status?.webhookConfigured ? "Server Webhook Active" : "Paste Webhook URL"}
            </Badge>
          </div>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            <Input
              aria-label="Discord Webhook URL"
              placeholder="https://discord.com/api/webhooks/... (optional if DISCORD_WEBHOOK_URL set)"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
            />
            <Input
              aria-label="Announcement Title"
              placeholder="Announcement title"
              value={announceTitle}
              onChange={(e) => setAnnounceTitle(e.target.value)}
            />
          </div>
          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
            <Textarea
              rows={2}
              value={announceMsg}
              onChange={(e) => setAnnounceMsg(e.target.value)}
              placeholder="Announce live giveaway, winner draw proof, or tournament match schedule to Discord..."
            />
            <Button
              onClick={handleSendWebhook}
              disabled={sendingAnnounce || !announceMsg.trim()}
              className="shrink-0 sm:self-end"
            >
              {sendingAnnounce ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Broadcast to Discord
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
