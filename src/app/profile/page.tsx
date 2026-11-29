"use client";

import React from "react";
import Link from "next/link";
import {
  LogOut,
  Save,
  Shield,
  Trophy,
  User,
} from "lucide-react";
import { InstagramIcon, YoutubeIcon } from "@/components/ui/brand-icons";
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
  }, []);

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

  return (
    <AppShell
      title="Profile & Settings"
      subtitle="Manage your creator identity, connected social accounts, giveaway history, and tournament records"
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#D4AF72]/60 bg-[#101010] font-display text-xl font-semibold text-[#D4AF72]">
                {(user?.displayName || "LA").slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold text-[#F5F0E8]">
                  {user?.displayName || "Guest Visitor"}
                </h2>
                <p className="text-xs text-[#929292]">
                  @{user?.username || "guest"} · {user?.email || "Not signed in"}
                </p>
              </div>
            </div>
            <Badge>{user?.role.toUpperCase() || "GUEST"}</Badge>
          </div>

          <form onSubmit={handleSave} className="mt-6 space-y-4">
            <div>
              <label htmlFor="prof-name" className="mb-1 block text-xs text-[#929292]">
                Display Name
              </label>
              <Input
                id="prof-name"
                value={displayName}
                onChange={(e) => setDisplayNameDraft(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="prof-bio" className="mb-1 block text-xs text-[#929292]">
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
                  className="inline-flex h-10 items-center rounded-md border border-[#303030] px-4 text-sm text-[#D4AF72] hover:border-[#D4AF72]"
                >
                  Sign In
                </Link>
              )}
            </div>
          </form>
        </Card>

        {/* Connected Accounts */}
        <Card className="p-6">
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F0E8]">
            <User className="h-4 w-4 text-[#D4AF72]" />
            Connected Accounts
          </h2>
          <div className="mt-4 space-y-3">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className="flex items-center justify-between rounded-lg border border-[#303030] bg-[#101010] p-3"
              >
                <div className="flex items-center gap-3">
                  {acc.platform === "youtube" ? (
                    <YoutubeIcon className="h-4 w-4 text-[#D4AF72]" />
                  ) : acc.platform === "instagram" ? (
                    <InstagramIcon className="h-4 w-4 text-[#D4AF72]" />
                  ) : (
                    <Shield className="h-4 w-4 text-[#D4AF72]" />
                  )}
                  <div>
                    <p className="text-xs font-semibold text-[#F5F0E8] uppercase">
                      {acc.platform}
                    </p>
                    <p className="text-[11px] text-[#929292]">{acc.handle}</p>
                  </div>
                </div>
                <Badge variant="success">Connected</Badge>
              </div>
            ))}
          </div>

          <div className="mt-5 space-y-2.5 border-t border-[#303030] pt-4">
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
          </div>
        </Card>
      </div>

      {/* History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-display text-lg font-semibold text-[#F5F0E8]">
            Giveaway History
          </h2>
          <div className="mt-4 space-y-2.5">
            {draws.map((d) => (
              <Link
                key={d.id}
                href={`/winners/${d.id}`}
                className="flex items-center justify-between rounded-lg border border-[#303030] bg-[#101010] px-4 py-3 hover:border-[#D4AF72]/50"
              >
                <div>
                  <p className="text-sm font-medium text-[#F5F0E8]">
                    {d.giveawayTitle}
                  </p>
                  <p className="text-xs text-[#929292]">
                    Winner: {d.winners.map((w) => w.username).join(", ")}
                  </p>
                </div>
                <Badge>{d.platform}</Badge>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F0E8]">
            <Trophy className="h-4 w-4 text-[#D4AF72]" />
            Tournament History
          </h2>
          <div className="mt-4 space-y-2.5">
            {tournaments.map((t) => (
              <Link
                key={t.id}
                href={`/tournaments/${t.id}`}
                className="flex items-center justify-between rounded-lg border border-[#303030] bg-[#101010] px-4 py-3 hover:border-[#D4AF72]/50"
              >
                <div>
                  <p className="text-sm font-medium text-[#F5F0E8]">{t.title}</p>
                  <p className="text-xs text-[#929292]">
                    {t.gameName} · {t.format.toUpperCase()}
                  </p>
                </div>
                <Badge variant="neutral">{t.status.replace("_", " ")}</Badge>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
