"use client";

import React from "react";
import { useSearchParams } from "next/navigation";
import {
  Award,
  CheckCircle2,
  Crown,
  Flame,
  Loader2,
  PlusCircle,
  Search,
  Shield,
  Swords,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  ConfigNoticeBanner,
  Input,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { getGameBanner } from "@/lib/games";
import { formatShortDate } from "@/lib/utils";
import type {
  CocChampion,
  CocClan,
  CocDispute,
  CocPlayer,
  CocTournament,
  CocWarChallenge,
  SiteAssets,
} from "@/lib/types";

type CocTab =
  | "overview"
  | "cvc"
  | "1v1"
  | "challenges"
  | "clans"
  | "players"
  | "rankings"
  | "create";

export function CocHubClient() {
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const paramTab = (searchParams.get("tab") as CocTab | null) || "overview";
  const [tabOverride, setTabOverride] = React.useState<{
    fromParam: CocTab;
    tab: CocTab;
  } | null>(null);
  const tab =
    tabOverride && tabOverride.fromParam === paramTab
      ? tabOverride.tab
      : paramTab;
  const setTab = React.useCallback(
    (next: CocTab) => setTabOverride({ fromParam: paramTab, tab: next }),
    [paramTab]
  );
  const [loading, setLoading] = React.useState(true);

  const [clans, setClans] = React.useState<CocClan[]>([]);
  const [players, setPlayers] = React.useState<CocPlayer[]>([]);
  const [tournaments, setTournaments] = React.useState<CocTournament[]>([]);
  const [challenges, setChallenges] = React.useState<CocWarChallenge[]>([]);
  const [disputes, setDisputes] = React.useState<CocDispute[]>([]);
  const [champions, setChampions] = React.useState<CocChampion[]>([]);
  const [siteAssets, setSiteAssets] = React.useState<SiteAssets | undefined>();

  // Lookup state
  const [lookupTag, setLookupTag] = React.useState("#2PP0J89R");
  const [lookupType, setLookupType] = React.useState<"clan" | "player">("clan");
  const [lookupNotice, setLookupNotice] = React.useState<string | null>(null);
  const [lookingUp, setLookingUp] = React.useState(false);

  // Forms
  const [newClanName, setNewClanName] = React.useState("");
  const [newClanTag, setNewClanTag] = React.useState("");
  const [newClanLeader, setNewClanLeader] = React.useState("");
  const [newClanLevel, setNewClanLevel] = React.useState(18);
  const [newClanDesc, setNewClanDesc] = React.useState("");

  const [newPlayerIgn, setNewPlayerIgn] = React.useState("");
  const [newPlayerTag, setNewPlayerTag] = React.useState("");
  const [newPlayerTh, setNewPlayerTh] = React.useState(16);

  // Challenge form
  const [chalClanName, setChalClanName] = React.useState("Obsidian Crown");
  const [chalClanTag, setChalClanTag] = React.useState("#2PP0J89R");
  const [chalSize, setChalSize] = React.useState<5 | 10 | 15 | 30>(5);
  const [chalMinTh, setChalMinTh] = React.useState(15);
  const [chalMaxTh, setChalMaxTh] = React.useState(17);
  const [chalNotes, setChalNotes] = React.useState(
    "15m Prep · 45m Battle · Screenshot War Log Required"
  );

  // Create CoC tournament form
  const [tourTitle, setTourTitle] = React.useState("");
  const [tourCategory, setTourCategory] = React.useState<
    "clan_vs_clan" | "individual_1v1"
  >("clan_vs_clan");
  const [tourFormat, setTourFormat] = React.useState("5v5");
  const [tourBracket, setTourBracket] = React.useState("single_elimination");
  const [tourMinTh, setTourMinTh] = React.useState(15);
  const [tourMaxTh, setTourMaxTh] = React.useState(17);
  const [tourPrize, setTourPrize] = React.useState(
    "Sponsor-Funded Gold Pass & Crown Banner"
  );
  const [tourDesc, setTourDesc] = React.useState("");

  // Quick register / score submission modals
  const [regName, setRegName] = React.useState("");
  const [regTag, setRegTag] = React.useState("");
  const [scoreInputs, setScoreInputs] = React.useState<
    Record<string, { sA: number; dA: number; sB: number; dB: number }>
  >({});

  const loadData = React.useCallback(() => {
    Promise.all([
      fetch("/api/coc").then((r) => r.json()),
      fetch("/api/assets").then((r) => r.json()).catch(() => null),
    ])
      .then(([d, a]) => {
        setClans(d.clans || []);
        setPlayers(d.players || []);
        setTournaments(d.tournaments || []);
        setChallenges(d.challenges || []);
        setDisputes(d.disputes || []);
        setChampions(d.champions || []);
        if (a?.siteAssets) setSiteAssets(a.siteAssets);
      })
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApiLookup = async () => {
    setLookingUp(true);
    setLookupNotice(null);
    try {
      const res = await fetch(
        `/api/coc/lookup?type=${lookupType}&tag=${encodeURIComponent(lookupTag)}`
      );
      const data = await res.json();
      if (data.configured === false) {
        setLookupNotice(data.error);
        toast({
          title: "CoC API Token Not Configured",
          description: "Manual registration and verification remain active.",
          type: "info",
        });
        return;
      }
      if (data.error) {
        toast({ title: "Lookup error", description: data.error, type: "error" });
        return;
      }
      if (data.clan) {
        setNewClanName(data.clan.name);
        setNewClanTag(data.clan.tag);
        setNewClanLevel(data.clan.clanLevel);
        setNewClanDesc(data.clan.description);
        toast({
          title: "Clan fetched from Supercell API",
          description: `${data.clan.name} (Lv.${data.clan.clanLevel}) prefilled.`,
          type: "success",
        });
      } else if (data.player) {
        setNewPlayerIgn(data.player.name);
        setNewPlayerTag(data.player.tag);
        setNewPlayerTh(data.player.townHallLevel);
        toast({
          title: "Player fetched from Supercell API",
          description: `${data.player.name} (TH${data.player.townHallLevel}) prefilled.`,
          type: "success",
        });
      }
    } finally {
      setLookingUp(false);
    }
  };

  const handleRegisterClan = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/coc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "register_clan",
        name: newClanName,
        clanTag: newClanTag,
        leaderName: newClanLeader,
        clanLevel: newClanLevel,
        description: newClanDesc,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Clan registration failed", description: data.error, type: "error" });
      return;
    }
    toast({
      title: "Clan registered",
      description: `${data.clan.name} (${data.clan.clanTag}) submitted for verification.`,
      type: "success",
    });
    setNewClanName("");
    setNewClanTag("");
    setNewClanLeader("");
    setNewClanDesc("");
    loadData();
  };

  const handleRegisterPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/coc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "register_player",
        inGameName: newPlayerIgn,
        playerTag: newPlayerTag,
        townHallLevel: newPlayerTh,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Player registration failed", description: data.error, type: "error" });
      return;
    }
    toast({
      title: "Player registered",
      description: `${data.player.inGameName} (TH${data.player.townHallLevel}) added to directory.`,
      type: "success",
    });
    setNewPlayerIgn("");
    setNewPlayerTag("");
    loadData();
  };

  const handlePostChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/coc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "post_challenge",
        challengerClanName: chalClanName,
        challengerClanTag: chalClanTag,
        warSize: chalSize,
        minTownHall: chalMinTh,
        maxTownHall: chalMaxTh,
        notes: chalNotes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Failed", description: data.error, type: "error" });
      return;
    }
    toast({
      title: "War challenge posted",
      description: `${chalSize}v${chalSize} open war challenge published.`,
      type: "success",
    });
    loadData();
  };

  const handleAcceptChallenge = async (challengeId: string) => {
    const res = await fetch("/api/coc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "accept_challenge",
        challengeId,
        acceptedByClanName: "Imperial Valour",
        acceptedByClanTag: "#8UV90PQL",
      }),
    });
    if (res.ok) {
      toast({
        title: "Challenge accepted",
        description: "Matchup ready for organizer schedule confirmation.",
        type: "success",
      });
      loadData();
    }
  };

  const handleCreateCocTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/coc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_tournament",
        title: tourTitle,
        category: tourCategory,
        format: tourFormat,
        bracketType: tourBracket,
        warSize: tourCategory === "clan_vs_clan" ? Number(tourFormat.replace("v5", "").replace(/\D/g, "")) || 5 : undefined,
        minTownHall: tourMinTh,
        maxTownHall: tourMaxTh,
        sponsorPrizeSummary: tourPrize,
        description: tourDesc,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Error", description: data.error, type: "error" });
      return;
    }
    toast({
      title: "CoC tournament launched",
      description: `${data.tournament.title} is open for free registration.`,
      type: "success",
    });
    setTourTitle("");
    setTourDesc("");
    setTab(tourCategory === "clan_vs_clan" ? "cvc" : "1v1");
    loadData();
  };

  const handleRegisterSide = async (tournamentId: string) => {
    if (!regName.trim() || !regTag.trim()) {
      toast({
        title: "Enter Name & #TAG",
        description: "Provide the clan/player name and Supercell #TAG first.",
        type: "error",
      });
      return;
    }
    const res = await fetch("/api/coc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "register_side",
        tournamentId,
        name: regName,
        tag: regTag,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Registration error", description: data.error, type: "error" });
      return;
    }
    toast({
      title: "Registered successfully",
      description: `${regName} (${regTag}) entered the bracket.`,
      type: "success",
    });
    setRegName("");
    setRegTag("");
    loadData();
  };

  const handleSubmitOrVerifyFixture = async (
    tournamentId: string,
    fixtureId: string,
    mode: "submit_war_result" | "verify_war_result",
    defaults: { sA: number; dA: number; sB: number; dB: number }
  ) => {
    const vals = scoreInputs[fixtureId] || defaults;
    const res = await fetch("/api/coc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: mode,
        tournamentId,
        fixtureId,
        starsA: vals.sA,
        destructionA: vals.dA,
        starsB: vals.sB,
        destructionB: vals.dB,
      }),
    });
    if (res.ok) {
      toast({
        title:
          mode === "verify_war_result"
            ? "War Result Verified"
            : "War Score Submitted",
        description: "Bracket standings & audit log updated.",
        type: "success",
      });
      loadData();
    }
  };

  const handleRaiseDispute = async (
    fixtureId: string,
    tournamentTitle: string
  ) => {
    const res = await fetch("/api/coc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "raise_dispute",
        fixtureId,
        tournamentTitle,
        raisedBy: "Clan Captain",
        reason: "Requesting organizer review of war log screenshot and destruction %.",
      }),
    });
    if (res.ok) {
      toast({
        title: "Dispute submitted",
        description: "Flagged for admin/organizer review in Admin Panel.",
        type: "info",
      });
      loadData();
    }
  };

  const cvcTournaments = tournaments.filter((t) => t.category === "clan_vs_clan");
  const soloTournaments = tournaments.filter((t) => t.category === "individual_1v1");

  const tabs: Array<{ id: CocTab; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "cvc", label: `Clan vs Clan (${cvcTournaments.length})` },
    { id: "1v1", label: `Individual 1v1 (${soloTournaments.length})` },
    { id: "challenges", label: `War Challenges (${challenges.length})` },
    { id: "clans", label: `Clans (${clans.length})` },
    { id: "players", label: `Players (${players.length})` },
    { id: "rankings", label: "Rankings & Hall of Fame" },
    { id: "create", label: "+ Create CoC Tournament" },
  ];

  const renderTournamentList = (list: CocTournament[]) => (
    <div className="space-y-6">
      <Card className="p-5">
        <p className="text-xs font-semibold text-[#A78BFA]">
          Quick Tournament Registration
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Input
            aria-label="Clan or Player Name"
            placeholder="Clan or Player Name (e.g. Obsidian Crown)"
            value={regName}
            onChange={(e) => setRegName(e.target.value)}
          />
          <Input
            aria-label="Supercell Tag"
            placeholder="Supercell #TAG (e.g. #2PP0J89R)"
            value={regTag}
            onChange={(e) => setRegTag(e.target.value)}
          />
        </div>
      </Card>

      {list.map((tour) => (
        <Card key={tour.id} className="p-6">
          <div className="flex flex-col justify-between gap-4 border-b border-[#302D55] pb-5 lg:flex-row lg:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge>{tour.format.toUpperCase()}</Badge>
                <Badge variant="neutral">{tour.thDivisionLabel}</Badge>
                <Badge variant="success">Free Player Entry</Badge>
                <Badge variant="neutral">
                  {tour.bracketType.replace("_", " ")}
                </Badge>
              </div>
              <h2 className="font-display mt-3 text-2xl font-semibold text-[#F5F5FF]">
                {tour.title}
              </h2>
              <p className="mt-1 text-sm text-[#A5A4C4]">{tour.description}</p>
              <p className="mt-2 text-xs text-[#A78BFA]">
                Protocol: {tour.challengeProtocol} · Prize: {tour.sponsorPrizeSummary}
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
              <span className="text-xs text-[#A5A4C4]">
                {tour.registeredSides.length} / {tour.maxParticipants} Registered
              </span>
              <Button size="sm" onClick={() => handleRegisterSide(tour.id)}>
                Register Above Entry
              </Button>
            </div>
          </div>

          {/* Registered Sides */}
          <div className="mt-4">
            <p className="text-xs font-semibold tracking-wider text-[#A5A4C4] uppercase">
              Registered Participants
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {tour.registeredSides.map((side) => (
                <span
                  key={side.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#302D55] bg-[#100F26] px-3 py-1.5 text-xs text-[#F5F5FF]"
                >
                  <span className="text-[#A78BFA]">#{side.seed}</span>
                  <span>{side.name}</span>
                  <span className="font-mono text-[#A5A4C4]">{side.tag}</span>
                </span>
              ))}
              {tour.registeredSides.length === 0 && (
                <span className="text-xs text-[#A5A4C4]">
                  No entries yet. Be the first to register!
                </span>
              )}
            </div>
          </div>

          {/* Fixtures & War Result Verification */}
          {tour.fixtures.length > 0 && (
            <div className="mt-6 space-y-3">
              <p className="text-xs font-semibold tracking-wider text-[#A5A4C4] uppercase">
                War / Match Fixtures (In-Game Result Kept Separate From Competition Points)
              </p>
              {tour.fixtures.map((fix) => {
                const current = scoreInputs[fix.id] || {
                  sA: fix.submittedStarsA,
                  dA: fix.submittedDestructionA,
                  sB: fix.submittedStarsB,
                  dB: fix.submittedDestructionB,
                };
                return (
                  <div
                    key={fix.id}
                    className="rounded-xl border border-[#302D55] bg-[#171632] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#A78BFA]">
                        Round {fix.roundNumber} · Match #{fix.matchNumber} ·{" "}
                        {fix.challengeProtocol}
                      </span>
                      <Badge
                        variant={
                          fix.status === "verified"
                            ? "success"
                            : fix.status === "disputed"
                            ? "danger"
                            : "warning"
                        }
                      >
                        {fix.status.toUpperCase()}
                      </Badge>
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-[#302D55] bg-[#100F26] p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#F5F5FF]">
                            {fix.sideAName}{" "}
                            <span className="font-mono text-xs text-[#A5A4C4]">
                              {fix.sideATag}
                            </span>
                          </span>
                          <span className="text-sm font-semibold text-[#A78BFA]">
                            {fix.verifiedStarsA ?? fix.submittedStarsA}★ (
                            {fix.verifiedDestructionA ?? fix.submittedDestructionA}%)
                          </span>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <Input
                            aria-label={`${fix.sideAName} stars`}
                            type="number"
                            min={0}
                            max={90}
                            value={current.sA}
                            onChange={(e) =>
                              setScoreInputs((prev) => ({
                                ...prev,
                                [fix.id]: { ...current, sA: Number(e.target.value) },
                              }))
                            }
                            placeholder="Stars"
                          />
                          <Input
                            aria-label={`${fix.sideAName} destruction percent`}
                            type="number"
                            min={0}
                            max={100}
                            step="0.1"
                            value={current.dA}
                            onChange={(e) =>
                              setScoreInputs((prev) => ({
                                ...prev,
                                [fix.id]: { ...current, dA: Number(e.target.value) },
                              }))
                            }
                            placeholder="Destruction %"
                          />
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#302D55] bg-[#100F26] p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#F5F5FF]">
                            {fix.sideBName}{" "}
                            <span className="font-mono text-xs text-[#A5A4C4]">
                              {fix.sideBTag}
                            </span>
                          </span>
                          <span className="text-sm font-semibold text-[#A78BFA]">
                            {fix.verifiedStarsB ?? fix.submittedStarsB}★ (
                            {fix.verifiedDestructionB ?? fix.submittedDestructionB}%)
                          </span>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <Input
                            aria-label={`${fix.sideBName} stars`}
                            type="number"
                            min={0}
                            max={90}
                            value={current.sB}
                            onChange={(e) =>
                              setScoreInputs((prev) => ({
                                ...prev,
                                [fix.id]: { ...current, sB: Number(e.target.value) },
                              }))
                            }
                            placeholder="Stars"
                          />
                          <Input
                            aria-label={`${fix.sideBName} destruction percent`}
                            type="number"
                            min={0}
                            max={100}
                            step="0.1"
                            value={current.dB}
                            onChange={(e) =>
                              setScoreInputs((prev) => ({
                                ...prev,
                                [fix.id]: { ...current, dB: Number(e.target.value) },
                              }))
                            }
                            placeholder="Destruction %"
                          />
                        </div>
                      </div>
                    </div>

                    {fix.inGameWarResult && (
                      <p className="mt-2.5 text-xs text-[#A5A4C4]">
                        Raw In-Game War Log:{" "}
                        <span className="text-[#F5F5FF]">{fix.inGameWarResult}</span>
                        {" · "}Custom Points: {fix.customPointsA} vs {fix.customPointsB}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleSubmitOrVerifyFixture(
                            tour.id,
                            fix.id,
                            "submit_war_result",
                            current
                          )
                        }
                      >
                        Submit Result + Proof
                      </Button>
                      <Button
                        size="sm"
                        onClick={() =>
                          handleSubmitOrVerifyFixture(
                            tour.id,
                            fix.id,
                            "verify_war_result",
                            current
                          )
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Organizer Verify
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleRaiseDispute(fix.id, tour.title)}
                      >
                        Raise Dispute
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ))}
    </div>
  );

  return (
    <AppShell
      title="Clash of Clans Competitive Ecosystem"
      subtitle="Flagship Clan vs Clan Wars (5v5–30v30), Individual 1v1 Town Hall Brackets & War Challenge Marketplace"
      actions={
        <Button size="sm" onClick={() => setTab("create")}>
          <PlusCircle className="h-3.5 w-3.5" />
          Create CoC Tournament
        </Button>
      }
    >
      <div className="overflow-hidden rounded-3xl border border-[#6366F1]/55 bg-[#1D1B3B] shadow-[0_20px_50px_-20px_rgba(99,102,241,0.45)]">
        <div className="grid items-center lg:grid-cols-12">
          <div className="min-w-0 p-6 sm:p-8 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Flagship Arena
              </Badge>
              <Badge variant="success">Free Player Entry · Compliant</Badge>
            </div>
            <h2 className="font-display mt-3 text-2xl font-bold text-[#F5F5FF] sm:text-3xl">
              Clash of Clans Wars, 1v1 &amp; Clan Leagues
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A5A4C4] sm:text-sm">
              Compete in 5v5, 10v10, 15v15, 30v30, and Custom Wars, Town Hall
              Divisions (TH10–TH18), War Challenge Matchmaking, and verified Clan
              &amp; Player Leaderboards.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Button size="sm" onClick={() => setTab("cvc")}>
                Clan vs Clan Wars
              </Button>
              <Button size="sm" variant="outline" onClick={() => setTab("1v1")}>
                Individual 1v1
              </Button>
              <Button size="sm" variant="outline" onClick={() => setTab("challenges")}>
                War Challenges
              </Button>
              <Button size="sm" variant="outline" onClick={() => setTab("rankings")}>
                Rankings &amp; Champions
              </Button>
            </div>
          </div>
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#100F26] lg:col-span-5 lg:aspect-auto lg:h-full lg:min-h-[250px]">
            <img
              src={getGameBanner("clash-of-clans", siteAssets)}
              alt="Clash of Clans hero banner artwork"
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1D1B3B] via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#1D1B3B] lg:via-transparent lg:to-transparent" />
          </div>
        </div>
      </div>

      <ConfigNoticeBanner
        tone="compliance"
        title="Supercell Tournament Guidelines & Free-Entry Compliance Active"
        message="All Clash of Clans competitions on LuckyArena are strictly free for players to enter—no player entry fees, wagering, or pooled-stake payouts are enabled. Prizes are community honor or organizer/sponsor-funded subject to applicable guidelines. Official Supercell API lookup is supported server-side with full manual verification fallback."
      />

      {/* Responsive Tab Bar */}
      <div
        role="tablist"
        aria-label="Clash of Clans sections"
        className="flex flex-wrap gap-2 border-b border-[#302D55] pb-3"
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`shrink-0 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === item.id
                ? "border-[#A78BFA] bg-[#6366F1] font-semibold text-[#F5F5FF]"
                : "border-[#302D55] bg-[#1D1B3B] text-[#A5A4C4] hover:text-[#F5F5FF]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          {tab === "overview" && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    label: "Active CoC Tournaments",
                    val: tournaments.length,
                    icon: <Swords className="h-4 w-4 text-[#A78BFA]" />,
                  },
                  {
                    label: "Verified Clans",
                    val: clans.filter((c) => c.verificationStatus === "verified").length,
                    icon: <Shield className="h-4 w-4 text-[#A78BFA]" />,
                  },
                  {
                    label: "Open War Challenges",
                    val: challenges.filter((c) => c.status === "open").length,
                    icon: <Flame className="h-4 w-4 text-[#A78BFA]" />,
                  },
                  {
                    label: "Open Disputes",
                    val: disputes.filter((d) => d.status === "open").length,
                    icon: <Award className="h-4 w-4 text-[#A78BFA]" />,
                  },
                ].map((stat) => (
                  <Card key={stat.label} className="p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-[#A5A4C4] uppercase">
                        {stat.label}
                      </p>
                      {stat.icon}
                    </div>
                    <p className="font-display mt-2 text-3xl font-semibold text-[#F5F5FF]">
                      {stat.val}
                    </p>
                  </Card>
                ))}
              </div>

              {/* Official CoC API Lookup Panel */}
              <Card className="p-6">
                <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
                  Official Clash of Clans API Tag Lookup
                </h2>
                <p className="mt-1 text-xs text-[#A5A4C4]">
                  Look up real-time Supercell clan or player profiles via{" "}
                  <code>COC_API_TOKEN</code> (server-side only), or register manually.
                </p>
                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <Select
                    aria-label="Lookup type"
                    value={lookupType}
                    onChange={(e) =>
                      setLookupType(e.target.value as "clan" | "player")
                    }
                    className="sm:w-40"
                  >
                    <option value="clan">Clan #TAG</option>
                    <option value="player">Player #TAG</option>
                  </Select>
                  <Input
                    aria-label="Supercell tag"
                    value={lookupTag}
                    onChange={(e) => setLookupTag(e.target.value)}
                    placeholder="#2PP0J89R"
                  />
                  <Button onClick={handleApiLookup} disabled={lookingUp}>
                    {lookingUp ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                    Sync Tag
                  </Button>
                </div>
                {lookupNotice && (
                  <p className="mt-3 text-xs text-amber-300">{lookupNotice}</p>
                )}
              </Card>

              {/* Featured Tournaments Preview */}
              <div className="grid gap-4 md:grid-cols-2">
                {tournaments.map((t) => (
                  <Card key={t.id} hoverable className="p-6">
                    <div className="flex items-center justify-between">
                      <Badge>
                        {t.category === "clan_vs_clan"
                          ? "Clan vs Clan"
                          : "Individual 1v1"}{" "}
                        · {t.format.toUpperCase()}
                      </Badge>
                      <span className="text-xs text-[#A5A4C4]">
                        {t.thDivisionLabel}
                      </span>
                    </div>
                    <h3 className="font-display mt-3 text-xl font-semibold text-[#F5F5FF]">
                      {t.title}
                    </h3>
                    <p className="mt-2 text-xs text-[#A5A4C4]">
                      {t.description}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-[#302D55] pt-4 text-xs">
                      <span className="text-[#A78BFA]">
                        {t.registeredSides.length}/{t.maxParticipants} joined
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setTab(t.category === "clan_vs_clan" ? "cvc" : "1v1")
                        }
                        className="font-semibold text-[#F5F5FF] hover:text-[#A78BFA]"
                      >
                        Manage Bracket →
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {tab === "cvc" && renderTournamentList(cvcTournaments)}
          {tab === "1v1" && renderTournamentList(soloTournaments)}

          {tab === "challenges" && (
            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="p-6">
                <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
                  Post War Challenge
                </h2>
                <form onSubmit={handlePostChallenge} className="mt-4 space-y-3">
                  <Input
                    aria-label="Challenger clan name"
                    placeholder="Clan Name"
                    value={chalClanName}
                    onChange={(e) => setChalClanName(e.target.value)}
                    required
                  />
                  <Input
                    aria-label="Challenger clan tag"
                    placeholder="Clan Tag (#...)"
                    value={chalClanTag}
                    onChange={(e) => setChalClanTag(e.target.value)}
                    required
                  />
                  <Select
                    aria-label="War size"
                    value={chalSize}
                    onChange={(e) =>
                      setChalSize(Number(e.target.value) as 5 | 10 | 15 | 30)
                    }
                  >
                    <option value={5}>5v5 Mini War</option>
                    <option value={10}>10v10 Small War</option>
                    <option value={15}>15v15 Standard War</option>
                    <option value={30}>30v30 Large War</option>
                  </Select>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      aria-label="Minimum Town Hall"
                      type="number"
                      min={1}
                      max={18}
                      value={chalMinTh}
                      onChange={(e) => setChalMinTh(Number(e.target.value))}
                    />
                    <Input
                      aria-label="Maximum Town Hall"
                      type="number"
                      min={1}
                      max={18}
                      value={chalMaxTh}
                      onChange={(e) => setChalMaxTh(Number(e.target.value))}
                    />
                  </div>
                  <Textarea
                    aria-label="Challenge notes"
                    rows={3}
                    value={chalNotes}
                    onChange={(e) => setChalNotes(e.target.value)}
                  />
                  <Button type="submit" className="w-full">
                    Publish War Challenge
                  </Button>
                </form>
              </Card>

              <div className="space-y-4 lg:col-span-2">
                {challenges.map((c) => (
                  <Card key={c.id} className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge>
                          {c.warSize}v{c.warSize} WAR
                        </Badge>
                        <Badge variant="neutral">
                          TH{c.minTownHall}–TH{c.maxTownHall}
                        </Badge>
                      </div>
                      <Badge
                        variant={c.status === "open" ? "success" : "gold"}
                      >
                        {c.status.toUpperCase()}
                      </Badge>
                    </div>
                    <h3 className="font-display mt-3 text-xl font-semibold text-[#F5F5FF]">
                      {c.challengerClanName}{" "}
                      <span className="font-mono text-sm text-[#A5A4C4]">
                        {c.challengerClanTag}
                      </span>
                    </h3>
                    <p className="mt-1.5 text-xs text-[#A5A4C4]">{c.notes}</p>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#302D55] pt-3 text-xs">
                      <span className="text-[#A5A4C4]">
                        Proposed: {formatShortDate(c.proposedTime)}
                      </span>
                      {c.status === "open" ? (
                        <Button
                          size="sm"
                          onClick={() => handleAcceptChallenge(c.id)}
                        >
                          Accept Challenge
                        </Button>
                      ) : (
                        <span className="font-medium text-[#A78BFA]">
                          Accepted by {c.acceptedByClanName} ({c.acceptedByClanTag})
                        </span>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {tab === "clans" && (
            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="p-6">
                <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
                  Register Clan
                </h2>
                <form onSubmit={handleRegisterClan} className="mt-4 space-y-3">
                  <Input
                    aria-label="Clan Name"
                    placeholder="Clan Name"
                    value={newClanName}
                    onChange={(e) => setNewClanName(e.target.value)}
                    required
                  />
                  <Input
                    aria-label="Clan Tag"
                    placeholder="Clan Tag (#2PP0J89R)"
                    value={newClanTag}
                    onChange={(e) => setNewClanTag(e.target.value)}
                    required
                  />
                  <Input
                    aria-label="Leader Name"
                    placeholder="Leader IGN"
                    value={newClanLeader}
                    onChange={(e) => setNewClanLeader(e.target.value)}
                    required
                  />
                  <Input
                    aria-label="Clan Level"
                    type="number"
                    min={1}
                    max={40}
                    value={newClanLevel}
                    onChange={(e) => setNewClanLevel(Number(e.target.value))}
                  />
                  <Textarea
                    aria-label="Clan Description"
                    rows={3}
                    placeholder="War roster & league history..."
                    value={newClanDesc}
                    onChange={(e) => setNewClanDesc(e.target.value)}
                  />
                  <Button type="submit" className="w-full">
                    Submit Clan for Verification
                  </Button>
                </form>
              </Card>

              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
                {clans.map((clan) => (
                  <Card key={clan.id} hoverable className="p-5">
                    <div className="flex items-center justify-between">
                      <Badge
                        variant={
                          clan.verificationStatus === "verified"
                            ? "success"
                            : "warning"
                        }
                      >
                        {clan.verificationStatus.toUpperCase()}
                      </Badge>
                      <span className="font-mono text-xs text-[#A78BFA]">
                        {clan.clanTag}
                      </span>
                    </div>
                    <h3 className="font-display mt-3 text-xl font-semibold text-[#F5F5FF]">
                      {clan.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#A5A4C4]">
                      Lv.{clan.clanLevel} · {clan.warLeague} · Leader:{" "}
                      {clan.leaderName}
                    </p>
                    <p className="mt-2 text-xs text-[#A5A4C4]">
                      {clan.description}
                    </p>
                    <div className="mt-4 flex justify-between border-t border-[#302D55] pt-3 text-xs">
                      <span className="text-[#F5F5FF]">
                        {clan.totalStars}★ Total
                      </span>
                      <span className="text-[#A78BFA]">
                        {clan.avgDestruction}% Avg Destr.
                      </span>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {tab === "players" && (
            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="p-6">
                <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
                  Register 1v1 Player
                </h2>
                <form onSubmit={handleRegisterPlayer} className="mt-4 space-y-3">
                  <Input
                    aria-label="In-Game Name"
                    placeholder="In-Game Name"
                    value={newPlayerIgn}
                    onChange={(e) => setNewPlayerIgn(e.target.value)}
                    required
                  />
                  <Input
                    aria-label="Player Tag"
                    placeholder="Player Tag (#9Q8V2YLP)"
                    value={newPlayerTag}
                    onChange={(e) => setNewPlayerTag(e.target.value)}
                    required
                  />
                  <div>
                    <label
                      htmlFor="p-th"
                      className="mb-1 block text-xs text-[#A5A4C4]"
                    >
                      Town Hall Level
                    </label>
                    <Input
                      id="p-th"
                      type="number"
                      min={1}
                      max={18}
                      value={newPlayerTh}
                      onChange={(e) => setNewPlayerTh(Number(e.target.value))}
                    />
                  </div>
                  <Button type="submit" className="w-full">
                    Register Player Profile
                  </Button>
                </form>
              </Card>

              <Card className="overflow-hidden lg:col-span-2">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#302D55] bg-[#171632] text-xs text-[#A5A4C4] uppercase">
                      <tr>
                        <th scope="col" className="px-4 py-3">
                          Player
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Town Hall
                        </th>
                        <th scope="col" className="px-4 py-3">
                          War Stars
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#302D55] bg-[#100F26]">
                      {players.map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#F5F5FF]">
                              {p.inGameName}
                            </p>
                            <p className="font-mono text-xs text-[#A5A4C4]">
                              {p.playerTag}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <Badge>TH {p.townHallLevel}</Badge>
                          </td>
                          <td className="px-4 py-3 text-[#F5F5FF]">
                            {p.warStars.toLocaleString()}★
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Badge variant={p.isVerified ? "success" : "warning"}>
                              {p.isVerified ? "Verified" : "Pending"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {tab === "rankings" && (
            <div className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="p-6">
                  <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F5FF]">
                    <Trophy className="h-5 w-5 text-[#A78BFA]" />
                    Clan Rankings
                  </h2>
                  <div className="mt-4 space-y-2.5">
                    {[...clans]
                      .sort((a, b) => b.totalStars - a.totalStars)
                      .map((clan, idx) => (
                        <div
                          key={clan.id}
                          className="flex items-center justify-between rounded-lg border border-[#302D55] bg-[#100F26] px-4 py-3"
                        >
                          <div>
                            <span className="mr-2 font-semibold text-[#A78BFA]">
                              #{idx + 1}
                            </span>
                            <span className="font-medium text-[#F5F5FF]">
                              {clan.name}
                            </span>
                            <span className="ml-2 font-mono text-xs text-[#A5A4C4]">
                              {clan.clanTag}
                            </span>
                          </div>
                          <div className="text-right text-xs">
                            <p className="font-semibold text-[#F5F5FF]">
                              {clan.totalStars}★ · {clan.wins}W
                            </p>
                            <p className="text-[#A5A4C4]">
                              {clan.avgDestruction}% avg
                            </p>
                          </div>
                        </div>
                      ))}
                  </div>
                </Card>

                <Card className="p-6">
                  <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F5FF]">
                    <UserCheck className="h-5 w-5 text-[#A78BFA]" />
                    Player 1v1 Rankings
                  </h2>
                  <div className="mt-4 space-y-2.5">
                    {[...players]
                      .sort((a, b) => b.warStars - a.warStars)
                      .map((p, idx) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-lg border border-[#302D55] bg-[#100F26] px-4 py-3"
                        >
                          <div>
                            <span className="mr-2 font-semibold text-[#A78BFA]">
                              #{idx + 1}
                            </span>
                            <span className="font-medium text-[#F5F5FF]">
                              {p.inGameName}
                            </span>
                            <span className="ml-2 text-xs text-[#A5A4C4]">
                              TH{p.townHallLevel}
                            </span>
                          </div>
                          <span className="text-xs font-semibold text-[#A78BFA]">
                            {p.warStars.toLocaleString()}★
                          </span>
                        </div>
                      ))}
                  </div>
                </Card>
              </div>

              <Card className="p-6">
                <h2 className="font-display flex items-center gap-2 text-xl font-semibold text-[#F5F5FF]">
                  <Crown className="h-5 w-5 text-[#A78BFA]" />
                  Hall of Fame — Past Champions
                </h2>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {champions.map((ch) => (
                    <div
                      key={ch.id}
                      className="rounded-xl border border-[#A78BFA]/40 bg-[#100F26] p-5"
                    >
                      <div className="flex items-center justify-between">
                        <Badge>{ch.seasonLabel}</Badge>
                        <span className="text-xs text-[#A5A4C4]">
                          {ch.category}
                        </span>
                      </div>
                      <h3 className="font-display mt-3 text-2xl font-semibold text-[#A78BFA]">
                        {ch.winnerName}
                      </h3>
                      <p className="text-xs text-[#F5F5FF]">
                        {ch.tournamentTitle} · {ch.winnerTag}
                      </p>
                      <p className="mt-2 text-xs text-[#A5A4C4]">
                        {ch.totalStars}★ · {ch.avgDestruction}% Avg Destruction
                      </p>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {tab === "create" && (
            <Card className="max-w-3xl p-6 sm:p-8">
              <h2 className="font-display text-2xl font-semibold text-[#F5F5FF]">
                Create Clash of Clans Tournament
              </h2>
              <p className="mt-1 text-xs text-[#A5A4C4]">
                Player participation is strictly free per Supercell Tournament
                Guidelines.
              </p>

              <form onSubmit={handleCreateCocTournament} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="coc-t-title" className="mb-1 block text-xs text-[#A5A4C4]">
                    Tournament Title
                  </label>
                  <Input
                    id="coc-t-title"
                    value={tourTitle}
                    onChange={(e) => setTourTitle(e.target.value)}
                    placeholder="e.g. Royal 10v10 Winter Crown Cup"
                    required
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="coc-t-cat" className="mb-1 block text-xs text-[#A5A4C4]">
                      Category
                    </label>
                    <Select
                      id="coc-t-cat"
                      value={tourCategory}
                      onChange={(e) => {
                        const val = e.target.value as "clan_vs_clan" | "individual_1v1";
                        setTourCategory(val);
                        setTourFormat(val === "clan_vs_clan" ? "5v5" : "1v1_bo3");
                      }}
                    >
                      <option value="clan_vs_clan">Clan vs Clan</option>
                      <option value="individual_1v1">Individual 1v1</option>
                    </Select>
                  </div>

                  <div>
                    <label htmlFor="coc-t-fmt" className="mb-1 block text-xs text-[#A5A4C4]">
                      Format
                    </label>
                    <Select
                      id="coc-t-fmt"
                      value={tourFormat}
                      onChange={(e) => setTourFormat(e.target.value)}
                    >
                      {tourCategory === "clan_vs_clan" ? (
                        <>
                          <option value="5v5">5v5 Mini War</option>
                          <option value="10v10">10v10 Small War</option>
                          <option value="15v15">15v15 Standard War</option>
                          <option value="30v30">30v30 Large War</option>
                          <option value="clan_league">Clan League</option>
                          <option value="custom_war">Custom War</option>
                        </>
                      ) : (
                        <>
                          <option value="1v1_bo1">1v1 Best of 1</option>
                          <option value="1v1_bo3">1v1 Best of 3</option>
                          <option value="best_attacker">Best Attacker</option>
                          <option value="best_defender">Best Defender</option>
                        </>
                      )}
                    </Select>
                  </div>

                  <div>
                    <label htmlFor="coc-t-brk" className="mb-1 block text-xs text-[#A5A4C4]">
                      Bracket Engine
                    </label>
                    <Select
                      id="coc-t-brk"
                      value={tourBracket}
                      onChange={(e) => setTourBracket(e.target.value)}
                    >
                      <option value="single_elimination">Single Elimination</option>
                      <option value="double_elimination">Double Elimination</option>
                      <option value="round_robin">Round Robin</option>
                      <option value="league">League Table</option>
                    </Select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="coc-min-th" className="mb-1 block text-xs text-[#A5A4C4]">
                      Min Town Hall
                    </label>
                    <Input
                      id="coc-min-th"
                      type="number"
                      min={1}
                      max={18}
                      value={tourMinTh}
                      onChange={(e) => setTourMinTh(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label htmlFor="coc-max-th" className="mb-1 block text-xs text-[#A5A4C4]">
                      Max Town Hall
                    </label>
                    <Input
                      id="coc-max-th"
                      type="number"
                      min={1}
                      max={18}
                      value={tourMaxTh}
                      onChange={(e) => setTourMaxTh(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label htmlFor="coc-prize" className="mb-1 block text-xs text-[#A5A4C4]">
                      Sponsor / Community Prize
                    </label>
                    <Input
                      id="coc-prize"
                      value={tourPrize}
                      onChange={(e) => setTourPrize(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="coc-desc" className="mb-1 block text-xs text-[#A5A4C4]">
                    Rules &amp; Challenge Protocol
                  </label>
                  <Textarea
                    id="coc-desc"
                    rows={3}
                    value={tourDesc}
                    onChange={(e) => setTourDesc(e.target.value)}
                    placeholder="Specify prep/battle durations, siege/CC rules, and screenshot proof requirements..."
                  />
                </div>

                <Button type="submit" size="lg">
                  <Users className="h-4 w-4" />
                  Launch Free-to-Enter CoC Tournament
                </Button>
              </form>
            </Card>
          )}
        </>
      )}
    </AppShell>
  );
}
