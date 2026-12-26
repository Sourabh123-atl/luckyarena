"use client";

import React from "react";
import Link from "next/link";
import {
  Award,
  Flame,
  LogOut,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Trophy,
  User,
  Zap,
} from "lucide-react";
import {
  DiscordIcon,
  InstagramIcon,
  YoutubeIcon,
} from "@/components/ui/brand-icons";
import { GiveawayProfileModal } from "@/components/giveaways/GiveawayProfileModal";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/auth/auth-context";
import {
  Badge,
  Button,
  Card,
  Input,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import type { ConnectedAccount, GiveawayDrawLog, Tournament } from "@/lib/types";

export default function ProfileSettingsPage() {
  const { user, signOut, setUserState } = useAuth();
  const { toast } = useToast();

  const [displayNameDraft, setDisplayNameDraft] = React.useState<string | null>(null);
  const [bioDraft, setBioDraft] = React.useState<string | null>(null);
  const displayName = displayNameDraft ?? user?.displayName ?? "";
  const bio = bioDraft ?? user?.bio ?? "";
  const [draws, setDraws] = React.useState<GiveawayDrawLog[]>([]);
  const [tournaments, setTournaments] = React.useState<Tournament[]>([]);
  const [accounts, setAccounts] = React.useState<ConnectedAccount[]>([]);
  const [ytHandle, setYtHandle] = React.useState("");
  const [cocTag, setCocTag] = React.useState("");
  const [sessions, setSessions] = React.useState<
    Array<{
      id: string;
      userAgentFamily: string;
      switchedAccountsCount: number;
      isRevoked: boolean;
      lastActiveAt: string;
      isCurrent: boolean;
    }>
  >([]);
  const [verifyModalOpen, setVerifyModalOpen] = React.useState(false);

  const loadSecurityData = React.useCallback(() => {
    fetch("/api/security/sessions", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.sessions) setSessions(d.sessions);
      })
      .catch(() => { });
  }, []);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/giveaways/history").then((r) => r.json()),
      fetch("/api/tournaments").then((r) => r.json()),
      fetch("/api/profile").then((r) => r.json()),
    ]).then(([g, t, p]) => {
      setDraws(g.draws || []);
      setTournaments(t.tournaments || []);
      setAccounts(p.connectedAccounts || []);
    });
    loadSecurityData();
  }, [loadSecurityData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: user?.id,
        displayName,
        bio,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Save failed", description: data.error, type: "error" });
      return;
    }
    setUserState(data.user);
    setDisplayNameDraft(null);
    setBioDraft(null);
    toast({
      title: "Profile saved",
      description: "Your profile changes are persisted.",
      type: "success",
    });
  };

  const handleLinkAccount = async (
    connectPlatform: "youtube" | "supercell",
    handle: string
  ) => {
    if (!handle.trim()) return;
    if (connectPlatform === "youtube") {
      const res = await fetch("/api/security/social-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform: "youtube", handle }),
      });
      const data = await res.json();
      if (res.ok) {
        setAccounts(data.accounts || []);
        setYtHandle("");
        toast({
          title: data.duplicateDetected ? "Security flag raised" : "Channel linked",
          description: data.message,
          type: data.duplicateDetected ? "info" : "success",
        });
        return;
      }
    }
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: user?.id,
        connectPlatform,
        handle,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setAccounts(data.connectedAccounts || []);
      if (connectPlatform === "youtube") setYtHandle("");
      if (connectPlatform === "supercell") setCocTag("");
      toast({
        title: "Account linked",
        description: `Saved ${handle} to your profile.`,
        type: "success",
      });
    }
  };

  const handleRevokeSession = async (sessionId?: string) => {
    const res = await fetch("/api/security/sessions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        sessionId ? { sessionId } : { revokeOtherSessions: true }
      ),
    });
    if (res.ok) {
      toast({ title: "Session revoked", type: "success" });
      loadSecurityData();
    }
  };

  const totalXp = React.useMemo(() => {
    const tourXp = tournaments.length * 180;
    const drawXp = draws.length * 90;
    const accXp = accounts.length * 150;
    const verifiedXp = user?.isVerified ? 350 : 0;
    return 150 + tourXp + drawXp + accXp + verifiedXp;
  }, [tournaments.length, draws.length, accounts.length, user?.isVerified]);

  const gamerLevel = Math.max(1, Math.floor(totalXp / 500) + 1);
  const levelProgressPct = Math.round(((totalXp % 500) / 500) * 100);

  return (
    <AppShell
      title="Gamer Identity & Settings"
      subtitle="Track your XP level, achievements, Discord & social accounts, security sessions, and tournament history"
    >
      {/* Gamer XP & Rank Showcase */}
      <Card className="border-[#232D4B] bg-gradient-to-r from-[#0D111C] via-[#111827] to-[#192238] p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#00E5FF]/50 bg-gradient-to-br from-[#8B5CF6]/30 to-[#FF3CAC]/30 font-display text-2xl font-bold text-[#F8FAFC] shadow-[0_0_24px_-6px_rgba(0,229,255,0.55)]">
              {(user?.displayName || "LA").slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">Level {gamerLevel}</Badge>
                <Badge variant="gold">
                  {gamerLevel >= 5 ? "Arena Legend" : gamerLevel >= 3 ? "Pro Challenger" : "Rising Competitor"}
                </Badge>
                {user?.isVerified && (
                  <Badge variant="success">Verified Player</Badge>
                )}
              </div>
              <h2 className="font-display mt-1.5 text-xl font-bold text-[#F8FAFC]">
                {user?.displayName || "Guest Competitor"}
              </h2>
              <p className="text-xs text-[#A5AEC8]">
                {totalXp.toLocaleString()} Total XP · {draws.length} Giveaways Tracked · {tournaments.length} Tournaments Active
              </p>
            </div>
          </div>

          <div className="w-full max-w-sm space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-ui font-bold text-[#00E5FF] uppercase">
                Next Level Progress
              </span>
              <span className="tabular-nums font-semibold text-[#F8FAFC]">
                {totalXp % 500} / 500 XP ({levelProgressPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#080A12] p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#00E5FF] to-[#FF3CAC] transition-all duration-500"
                style={{ width: `${Math.max(8, levelProgressPct)}%` }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#232D4B] bg-[#080A12] px-2.5 py-0.5 text-[#00E5FF]">
                <Flame className="h-3 w-3" /> {accounts.length} Linked IDs
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#232D4B] bg-[#080A12] px-2.5 py-0.5 text-[#FF3CAC]">
                <Award className="h-3 w-3" /> {user?.role === "admin" ? "Admin Shield" : "Fair-Play Member"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#232D4B] bg-[#080A12] px-2.5 py-0.5 text-[#8B5CF6]">
                <Zap className="h-3 w-3" /> Instant RNG Eligible
              </span>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#A78BFA]/60 bg-[#100F26] font-display text-xl font-semibold text-[#A78BFA]">
                {(user?.displayName || "LA").slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold text-[#F5F5FF]">
                  {user?.displayName || "Guest Visitor"}
                </h2>
                <p className="text-xs text-[#A5A4C4]">
                  @{user?.username || "guest"} · {user?.email || "Not signed in"}
                </p>
              </div>
            </div>
            <Badge>{user?.role.toUpperCase() || "GUEST"}</Badge>
          </div>

          <form onSubmit={handleSave} className="mt-6 space-y-4">
            <div>
              <label htmlFor="prof-name" className="mb-1 block text-xs text-[#A5A4C4]">
                Display Name
              </label>
              <Input
                id="prof-name"
                value={displayName}
                onChange={(e) => setDisplayNameDraft(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="prof-bio" className="mb-1 block text-xs text-[#A5A4C4]">
                Creator / Player Bio
              </label>
              <Textarea
                id="prof-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBioDraft(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <Button type="submit">
                <Save className="h-4 w-4" />
                Save Profile
              </Button>
              {user ? (
                <Button
                  variant="outline"
                  onClick={async () => {
                    await signOut();
                    toast({ title: "Signed out", type: "info" });
                  }}
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </Button>
              ) : (
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center rounded-md border border-[#302D55] px-4 text-sm text-[#A78BFA] hover:border-[#A78BFA]"
                >
                  Sign In
                </Link>
              )}
            </div>
          </form>
        </Card>

        {/* Connected Accounts */}
        <Card className="p-6">
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F5FF]">
            <User className="h-4 w-4 text-[#A78BFA]" />
            Connected Accounts
          </h2>
          <div className="mt-4 space-y-3">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className="flex items-center justify-between rounded-lg border border-[#302D55] bg-[#100F26] p-3"
              >
                <div className="flex items-center gap-3">
                  {acc.platform === "youtube" ? (
                    <YoutubeIcon className="h-4 w-4 text-red-400" />
                  ) : acc.platform === "instagram" ? (
                    <InstagramIcon className="h-4 w-4 text-[#FF3CAC]" />
                  ) : acc.platform === "discord" ? (
                    <DiscordIcon className="h-4 w-4 text-indigo-300" />
                  ) : (
                    <Shield className="h-4 w-4 text-[#00E5FF]" />
                  )}
                  <div>
                    <p className="text-xs font-semibold text-[#F5F5FF] uppercase">
                      {acc.platform}
                    </p>
                    <p className="text-[11px] text-[#A5A4C4]">{acc.handle}</p>
                  </div>
                </div>
                <Badge variant="success">Connected</Badge>
              </div>
            ))}
          </div>

          <div className="mt-5 space-y-2.5 border-t border-[#302D55] pt-4">
            <div className="flex gap-2">
              <Input
                aria-label="YouTube channel handle"
                placeholder="@YourChannel"
                value={ytHandle}
                onChange={(e) => setYtHandle(e.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleLinkAccount("youtube", ytHandle)}
              >
                Link YT
              </Button>
            </div>
            <div className="flex gap-2">
              <Input
                aria-label="Supercell Clash of Clans tag"
                placeholder="#9Q8V2YLP"
                value={cocTag}
                onChange={(e) => setCocTag(e.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleLinkAccount("supercell", cocTag)}
              >
                Link CoC
              </Button>
            </div>
            <Link
              href="/api/auth/discord?next=/profile"
              className="mt-1 inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/45 bg-indigo-500/15 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
            >
              <DiscordIcon className="h-4 w-4" />
              Connect Discord via OAuth2
            </Link>
          </div>
        </Card>
      </div>

      {/* Verification & Active Security Sessions */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F5FF]">
              <ShieldCheck className="h-4.5 w-4.5 text-[#A78BFA]" />
              Account Verification &amp; Active Sessions
            </h2>
            <p className="mt-1 text-xs text-[#A5A4C4]">
              Review active browser sessions, revoke unrecognized access, or upgrade your verification level for High-Security giveaways.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setVerifyModalOpen(true)}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Verify Email / CAPTCHA / OTP
            </Button>
            {sessions.length > 1 && (
              <Button
                size="sm"
                variant="danger"
                onClick={() => handleRevokeSession()}
              >
                Revoke Other Sessions
              </Button>
            )}
          </div>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {sessions.length === 0 ? (
            <p className="text-xs text-[#A5A4C4]">
              Sign in with your account to view and manage active security sessions.
            </p>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#302D55] bg-[#100F26] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-medium text-[#F5F5FF]">
                    {s.userAgentFamily}{" "}
                    {s.isCurrent ? (
                      <span className="text-[#A78BFA]">(Current)</span>
                    ) : null}
                  </p>
                  <p className="text-[11px] text-[#A5A4C4]">
                    {s.isRevoked ? "Revoked" : "Active"} · Shared switches:{" "}
                    {s.switchedAccountsCount}
                  </p>
                </div>
                {!s.isRevoked && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleRevokeSession(s.id)}
                  >
                    <Trash2 className="h-3 w-3" />
                    Revoke
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </Card>

      {/* History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
            Giveaway History
          </h2>
          <div className="mt-4 space-y-2.5">
            {draws.map((d) => (
              <Link
                key={d.id}
                href={`/winners/${d.id}`}
                className="flex items-center justify-between rounded-lg border border-[#302D55] bg-[#100F26] px-4 py-3 hover:border-[#A78BFA]/50"
              >
                <div>
                  <p className="text-sm font-medium text-[#F5F5FF]">
                    {d.giveawayTitle}
                  </p>
                  <p className="text-xs text-[#A5A4C4]">
                    Winner: {d.winners.map((w) => w.username).join(", ")}
                  </p>
                </div>
                <Badge>{d.platform}</Badge>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F5FF]">
            <Trophy className="h-4 w-4 text-[#A78BFA]" />
            Tournament History
          </h2>
          <div className="mt-4 space-y-2.5">
            {tournaments.map((t) => (
              <Link
                key={t.id}
                href={`/tournaments/${t.id}`}
                className="flex items-center justify-between rounded-lg border border-[#302D55] bg-[#100F26] px-4 py-3 hover:border-[#A78BFA]/50"
              >
                <div>
                  <p className="text-sm font-medium text-[#F5F5FF]">{t.title}</p>
                  <p className="text-xs text-[#A5A4C4]">
                    {t.gameName} · {t.format.toUpperCase()}
                  </p>
                </div>
                <Badge variant="neutral">{t.status.replace("_", " ")}</Badge>
              </Link>
            ))}
          </div>
        </Card>
      </div>
      <GiveawayProfileModal
        open={verifyModalOpen}
        onClose={() => setVerifyModalOpen(false)}
        giveawayTitle="Account Security Verification"
        prizeTitle="Participant Trust Profile"
      />
    </AppShell>
  );
}
