"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Crown, Shield, Swords, Trophy, Users } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Badge, Card, Skeleton } from "@/components/ui/primitives";
import { DiscordConnectPanel } from "@/components/discord/DiscordConnectPanel";
import type { CocClan, GiveawayDrawLog, TeamRecord } from "@/lib/types";

export default function CommunityPage() {
  const [loading, setLoading] = React.useState(true);
  const [clans, setClans] = React.useState<CocClan[]>([]);
  const [teams, setTeams] = React.useState<TeamRecord[]>([]);
  const [draws, setDraws] = React.useState<GiveawayDrawLog[]>([]);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/coc").then((r) => r.json()).catch(() => null),
      fetch("/api/teams").then((r) => r.json()).catch(() => null),
      fetch("/api/giveaways/history").then((r) => r.json()).catch(() => null),
    ])
      .then(([coc, teamData, drawData]) => {
        setClans(coc?.clans || []);
        setTeams(teamData?.teams || []);
        setDraws(drawData?.draws || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-[#100F26] text-[#F5F5FF]">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 space-y-10 px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#302D55] bg-gradient-to-br from-[#171632] to-[#1D1B3B] p-6 sm:p-10">
          <Badge variant="primary">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            LuckyArena Community
          </Badge>
          <h1 className="font-display mt-4 text-3xl font-bold text-[#F5F5FF] sm:text-4xl">
            Clans, Squads &amp; Creator Communities
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#A5A4C4]">
            Connect with verified Clash of Clans war clans, multi-game squads,
            and creator giveaway communities across LuckyArena.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/teams"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-5 text-xs font-semibold text-[#F5F5FF]"
            >
              Manage My Squads
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/coc?tab=challenges"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#302D55] bg-[#100F26] px-5 text-xs font-semibold text-[#F5F5FF] hover:border-[#6366F1]"
            >
              <Swords className="h-4 w-4 text-[#A78BFA]" />
              CoC War Challenges
            </Link>
          </div>
        </div>

        <DiscordConnectPanel returnTo="/community" />

        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F5F5FF]">
                  <Shield className="h-5 w-5 text-[#A78BFA]" />
                  Verified Clash of Clans Clans
                </h2>
                <Link href="/coc?tab=clans" className="text-xs text-[#A78BFA] hover:underline">
                  Full Directory →
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {clans.map((clan) => (
                  <div
                    key={clan.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#302D55] bg-[#171632] p-4"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#F5F5FF]">
                        {clan.name}{" "}
                        <span className="font-mono text-xs text-[#A5A4C4]">
                          {clan.clanTag}
                        </span>
                      </p>
                      <p className="text-xs text-[#A5A4C4]">
                        Lv.{clan.clanLevel} · {clan.warLeague} · Leader: {clan.leaderName}
                      </p>
                    </div>
                    <Badge variant="success">{clan.totalStars}★</Badge>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F5F5FF]">
                  <Trophy className="h-5 w-5 text-[#A78BFA]" />
                  Active Esports Squads
                </h2>
                <Link href="/teams" className="text-xs text-[#A78BFA] hover:underline">
                  Create Squad →
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {teams.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-[#302D55] bg-[#171632] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-[#F5F5FF]">
                        [{t.tag}] {t.name}
                      </p>
                      <Badge variant="primary">{t.game}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-[#A5A4C4]">
                      Members: {t.members.join(", ")}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-6 border-t border-[#302D55] pt-5">
                <h3 className="font-display flex items-center gap-2 text-base font-bold text-[#F5F5FF]">
                  <Crown className="h-4 w-4 text-[#A78BFA]" />
                  Recent Creator Giveaway Hosts
                </h3>
                <div className="mt-3 space-y-2">
                  {draws.slice(0, 3).map((d) => (
                    <Link
                      key={d.id}
                      href={`/winners/${d.id}`}
                      className="flex items-center justify-between rounded-xl border border-[#302D55] bg-[#171632] px-3.5 py-2.5 text-xs hover:border-[#6366F1]"
                    >
                      <span className="truncate font-medium text-[#F5F5FF]">
                        {d.hostUsername} · {d.giveawayTitle}
                      </span>
                      <span className="shrink-0 text-[#A78BFA]">View →</span>
                    </Link>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
