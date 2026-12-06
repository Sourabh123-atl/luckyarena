"use client";

import React from "react";
import { ShieldCheck, UserCheck } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { Button } from "@/components/ui/primitives";
import { GiveawayProfileModal } from "./GiveawayProfileModal";
import type { GiveawayPlatform } from "@/lib/types";

export function GiveawayLaunchProfileBar({
  giveawayKey,
  giveawayTitle,
  prizeTitle,
  platform,
}: {
  giveawayKey: string;
  giveawayTitle: string;
  prizeTitle: string;
  platform: GiveawayPlatform;
}) {
  const { user } = useAuth();
  const [open, setOpen] = React.useState(false);

  // Automatically pop user's profile when launching a giveaway picker
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const flag = `la_profile_pop_${giveawayKey}`;
    if (!sessionStorage.getItem(flag)) {
      sessionStorage.setItem(flag, "1");
      const timer = setTimeout(() => setOpen(true), 120);
      return () => clearTimeout(timer);
    }
  }, [giveawayKey]);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#302D55] bg-[#171632] px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-[#A5A4C4]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#A78BFA]" />
          <span>
            Anti-Fake Shield Active ·{" "}
            <strong className="text-[#F5F5FF]">
              {user ? `${user.displayName} (@${user.username})` : "Guest Profile"}
            </strong>
          </span>
        </div>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          <UserCheck className="h-3.5 w-3.5" />
          Profile &amp; Eligibility Check
        </Button>
      </div>

      <GiveawayProfileModal
        open={open}
        onClose={() => setOpen(false)}
        giveawayId={giveawayKey}
        giveawayTitle={giveawayTitle}
        prizeTitle={prizeTitle}
        platform={platform}
        showEntryAction
      />
    </>
  );
}
