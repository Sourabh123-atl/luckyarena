"use client";

import React from "react";
import { CheckCircle2, Crown } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  ConfigNoticeBanner,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

const PLANS = [
  {
    name: "Community Organizer",
    price: "Free",
    desc: "Run free-to-enter Clash of Clans wars, multi-game brackets, and verified giveaways.",
    features: [
      "Unlimited free-to-enter player tournaments",
      "YouTube & Instagram (OAuth/CSV) comment pickers",
      "Server-side crypto.randomInt winner certificates",
      "Basic bracket generation & leaderboards",
    ],
    cta: "Current Base Plan",
  },
  {
    name: "Organizer Pro",
    price: "$19 / mo",
    highlighted: true,
    desc: "Advanced tooling, custom clan branding, and war verification analytics for active organizers.",
    features: [
      "Custom tournament crest & organizer branding",
      "Priority dispute & evidence queue",
      "Extended CoC war analytics & CSV exports",
      "Sponsor prize showcase placements",
    ],
    cta: "Preview Organizer Pro",
  },
  {
    name: "Esports Studio",
    price: "$49 / mo",
    desc: "Designed for esports networks, multi-clan leagues, and creator collectives.",
    features: [
      "Multi-admin organizer team seats",
      "Season-long league tables & Hall of Fame",
      "Dedicated broadcast overlay JSON feeds",
      "Full audit log export",
    ],
    cta: "Contact Studio Team",
  },
];

export default function PlansPage() {
  const { toast } = useToast();

  return (
    <AppShell
      title="Organizer Plans & Compliance"
      subtitle="SaaS organizer tooling strictly separated from player participation and competition outcomes"
    >
      <ConfigNoticeBanner
        tone="compliance"
        title="Zero Pay-to-Play Policy"
        message="Player entry in Clash of Clans tournaments is always free. Organizer subscriptions unlock management, branding, and analytics tools only—never tournament entry advantages, match outcomes, or pooled player-stake prize distribution."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {PLANS.map((plan) => (
          <Card
            key={plan.name}
            className={`flex flex-col justify-between p-7 ${
              plan.highlighted ? "border-[#A78BFA]" : ""
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <Crown className="h-5 w-5 text-[#A78BFA]" aria-hidden="true" />
                {plan.highlighted && <Badge>Recommended</Badge>}
              </div>
              <h2 className="font-display mt-4 text-2xl font-semibold text-[#F5F5FF]">
                {plan.name}
              </h2>
              <p className="font-display mt-2 text-3xl font-semibold text-[#A78BFA]">
                {plan.price}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#A5A4C4]">
                {plan.desc}
              </p>
              <ul className="mt-6 space-y-2.5 text-xs text-[#F5F5FF]">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A78BFA]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Button
              variant={plan.highlighted ? "gold" : "outline"}
              className="mt-8 w-full"
              onClick={() =>
                toast({
                  title: `${plan.name} Selected`,
                  description:
                    "Billing checkout is intentionally disabled in this build until payment & legal approvals are configured.",
                  type: "info",
                })
              }
            >
              {plan.cta}
            </Button>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
