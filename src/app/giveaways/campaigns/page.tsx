"use client";

import React from "react";
import {
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { GiveawayProfileModal } from "@/components/giveaways/GiveawayProfileModal";
import { useAuth } from "@/components/auth/auth-context";
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  ToggleSwitch,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatShortDate } from "@/lib/utils";
import type {
  GiveawayCampaign,
  GiveawayEntryRecord,
  GiveawayPlatform,
  GiveawayRuleConfig,
  VerificationLevelRequired,
} from "@/lib/types";

export default function VerifiedGiveawayCampaignsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [campaigns, setCampaigns] = React.useState<GiveawayCampaign[]>([]);
  const [userEntries, setUserEntries] = React.useState<GiveawayEntryRecord[]>(
    []
  );
  const [selectedCampaign, setSelectedCampaign] =
    React.useState<GiveawayCampaign | null>(null);
  const [popupOpen, setPopupOpen] = React.useState(false);

  // Launch campaign form
  const [title, setTitle] = React.useState("");
  const [prizeTitle, setPrizeTitle] = React.useState("");
  const [platform, setPlatform] = React.useState<GiveawayPlatform>("youtube");
  const [verificationLevel, setVerificationLevel] =
    React.useState<VerificationLevelRequired>("standard");
  const [minAgeHours, setMinAgeHours] = React.useState(24);
  const [onePerSocial, setOnePerSocial] = React.useState(true);
  const [onePerUser, setOnePerUser] = React.useState(true);
  const [highValueReview, setHighValueReview] = React.useState(false);
  const [launching, setLaunching] = React.useState(false);

  const loadData = React.useCallback(async () => {
    const res = await fetch("/api/security/entries", { cache: "no-store" });
    const d = await res.json();
    setCampaigns(d.campaigns || []);
    setUserEntries(d.userEntries || []);
    if (!selectedCampaign && d.campaigns?.[0]) {
      setSelectedCampaign(d.campaigns[0]);
    }
  }, [selectedCampaign]);

  React.useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  // Automatically pop user's profile when opening giveaway campaigns arena
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const seen = sessionStorage.getItem("la_campaign_profile_popped");
    if (!seen) {
      sessionStorage.setItem("la_campaign_profile_popped", "1");
      const timer = setTimeout(() => setPopupOpen(true), 120);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleLaunchCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !prizeTitle.trim()) return;
    setLaunching(true);
    try {
      const rules: GiveawayRuleConfig = {
        verificationLevel,
        minAccountAgeHours: Number(minAgeHours) || 0,
        onePerSocialAccount: onePerSocial,
        onePerUserAccount: onePerUser,
        onePerVerifiedParticipant: true,
        allowMultipleEntries: false,
        highValueManualReview: highValueReview,
        autoLaunchProfilePopup: true,
      };

      const res = await fetch("/api/security/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "launch_campaign",
          title,
          prizeTitle,
          platform,
          rules,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({ title: "Launch failed", description: d.error, type: "error" });
        return;
      }

      setTitle("");
      setPrizeTitle("");
      setSelectedCampaign(d.campaign);
      // Automatically pop user profile upon giveaway launch
      setPopupOpen(true);
      toast({
        title: "Giveaway launched",
        description:
          "Fairness rules locked and participant verification profile opened.",
        type: "success",
      });
      await loadData();
    } finally {
      setLaunching(false);
    }
  };

  return (
    <AppShell
      title="Verified Giveaway Campaigns"
      subtitle="Launch rule-locked giveaways with participant profile verification popups and multi-account fraud protection"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#302D55] bg-[#1D1B3B] px-4 py-3">
        <div className="flex items-center gap-2.5 text-xs text-[#A5A4C4]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#A78BFA]" />
          <span>
            Signed in as{" "}
            <strong className="text-[#F5F5FF]">
              {user ? `@${user.username}` : "Guest"}
            </strong>{" "}
            · Profile popup automatically checks verification, account age, and anti-duplicate rules.
          </span>
        </div>
        <Button size="sm" variant="outline" onClick={() => setPopupOpen(true)}>
          <UserCheck className="h-3.5 w-3.5" />
          Open Profile &amp; Verify
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Active Verified Campaigns */}
        <div className="space-y-4 lg:col-span-7">
          <h2 className="font-display text-lg font-bold text-[#F5F5FF]">
            Active Verified Giveaways
          </h2>
          {campaigns.map((camp) => {
            const myEntry = userEntries.find((e) => e.giveawayId === camp.id);
            return (
              <Card key={camp.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="primary">
                        {camp.platform.toUpperCase()}
                      </Badge>
                      <Badge variant="neutral">
                        {camp.rules.verificationLevel.replace("_", " ")}
                      </Badge>
                      {camp.rules.minAccountAgeHours > 0 && (
                        <Badge variant="warning">
                          {camp.rules.minAccountAgeHours}h Account Age
                        </Badge>
                      )}
                    </div>
                    <h3 className="font-display mt-2 text-lg font-bold text-[#F5F5FF]">
                      {camp.title}
                    </h3>
                    <p className="text-xs text-[#A5A4C4]">
                      Prize: {camp.prizeTitle} · Host {camp.hostUsername} ·{" "}
                      {formatShortDate(camp.createdAt)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setSelectedCampaign(camp);
                      setPopupOpen(true);
                    }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Enter &amp; Check Profile
                  </Button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#302D55] pt-3 text-[11px] text-[#A5A4C4]">
                  <span>
                    Rules:{" "}
                    {camp.rules.onePerSocialAccount
                      ? "1 per verified social"
                      : "Multi social"}
                    {" · "}
                    {camp.rules.onePerUserAccount
                      ? "1 per LuckyArena account"
                      : "Multi account"}
                  </span>
                  {myEntry && (
                    <Badge
                      variant={
                        myEntry.status === "eligible"
                          ? "success"
                          : myEntry.status === "held"
                          ? "warning"
                          : "danger"
                      }
                    >
                      Your Entry: {myEntry.status.toUpperCase()} ({myEntry.riskLevel})
                    </Badge>
                  )}
                </div>
              </Card>
            );
          })}
        </div>

        {/* Organizer Launch Verified Giveaway */}
        <Card className="p-6 lg:col-span-5">
          <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F5F5FF]">
            <PlusCircle className="h-4.5 w-4.5 text-[#A78BFA]" />
            Launch Verified Giveaway
          </h2>
          <p className="mt-1 text-xs text-[#A5A4C4]">
            Launching immediately pops the participant verification profile so unfair multi-account entries are filtered upfront.
          </p>

          <form onSubmit={handleLaunchCampaign} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="camp-title" className="mb-1 block text-xs text-[#A5A4C4]">
                Giveaway Title
              </label>
              <Input
                id="camp-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Weekend TH17 Gold Pass Drop"
              />
            </div>

            <div>
              <label htmlFor="camp-prize" className="mb-1 block text-xs text-[#A5A4C4]">
                Prize Description
              </label>
              <Input
                id="camp-prize"
                required
                value={prizeTitle}
                onChange={(e) => setPrizeTitle(e.target.value)}
                placeholder="e.g. 2x Gold Pass + Headset"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="camp-plat" className="mb-1 block text-xs text-[#A5A4C4]">
                  Platform
                </label>
                <Select
                  id="camp-plat"
                  value={platform}
                  onChange={(e) =>
                    setPlatform(e.target.value as GiveawayPlatform)
                  }
                >
                  <option value="youtube">YouTube</option>
                  <option value="instagram">Instagram</option>
                  <option value="facebook">Facebook</option>
                  <option value="discord">Discord</option>
                  <option value="manual">Manual</option>
                </Select>
              </div>
              <div>
                <label htmlFor="camp-lvl" className="mb-1 block text-xs text-[#A5A4C4]">
                  Verification Level
                </label>
                <Select
                  id="camp-lvl"
                  value={verificationLevel}
                  onChange={(e) =>
                    setVerificationLevel(
                      e.target.value as VerificationLevelRequired
                    )
                  }
                >
                  <option value="basic">Basic (Verified Email)</option>
                  <option value="standard">Standard (Email + CAPTCHA)</option>
                  <option value="high_security">
                    High Security (Email + Phone OTP)
                  </option>
                  <option value="high_value">
                    High-Value (Manual Review + OTP)
                  </option>
                </Select>
              </div>
            </div>

            <div>
              <label htmlFor="camp-age" className="mb-1 block text-xs text-[#A5A4C4]">
                Minimum Account Age Waiting Period (hours)
              </label>
              <Input
                id="camp-age"
                type="number"
                min={0}
                max={720}
                value={minAgeHours}
                onChange={(e) => setMinAgeHours(Number(e.target.value || 0))}
              />
            </div>

            <div className="space-y-2">
              <ToggleSwitch
                id="rule-social"
                checked={onePerSocial}
                onChange={setOnePerSocial}
                label="One entry per verified social account"
              />
              <ToggleSwitch
                id="rule-user"
                checked={onePerUser}
                onChange={setOnePerUser}
                label="One entry per LuckyArena account"
              />
              <ToggleSwitch
                id="rule-hv"
                checked={highValueReview}
                onChange={setHighValueReview}
                label="High-value manual review hold"
              />
            </div>

            <Button type="submit" disabled={launching} className="w-full">
              <ShieldAlert className="h-4 w-4" />
              {launching ? "Launching..." : "Launch Giveaway & Open Profile"}
            </Button>
          </form>
        </Card>
      </div>

      <GiveawayProfileModal
        open={popupOpen}
        onClose={() => setPopupOpen(false)}
        giveawayId={selectedCampaign?.id}
        giveawayTitle={selectedCampaign?.title}
        prizeTitle={selectedCampaign?.prizeTitle}
        platform={selectedCampaign?.platform}
        rulesOverride={selectedCampaign?.rules}
        showEntryAction
        onEntrySubmitted={() => void loadData()}
      />
    </AppShell>
  );
}
