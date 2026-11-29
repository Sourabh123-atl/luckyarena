import { normalizeCocTag } from "./utils";

export interface CocApiClanResult {
  configured: boolean;
  error?: string;
  clan?: {
    tag: string;
    name: string;
    description: string;
    clanLevel: number;
    warLeague: string;
    members: number;
    badgeUrl?: string;
    memberList: Array<{
      tag: string;
      name: string;
      townHallLevel: number;
      role: "leader" | "co_leader" | "elder" | "member";
    }>;
  };
}

export interface CocApiPlayerResult {
  configured: boolean;
  error?: string;
  player?: {
    tag: string;
    name: string;
    townHallLevel: number;
    trophies: number;
    warStars: number;
    clanTag?: string;
    clanName?: string;
  };
}

function mapRole(apiRole: string): "leader" | "co_leader" | "elder" | "member" {
  switch (apiRole) {
    case "leader":
      return "leader";
    case "coLeader":
      return "co_leader";
    case "admin":
      return "elder";
    default:
      return "member";
  }
}

export async function fetchOfficialCocClan(
  rawTag: string
): Promise<CocApiClanResult> {
  const token = process.env.COC_API_TOKEN;
  if (!token) {
    return {
      configured: false,
      error:
        "COC_API_TOKEN is not configured on the server. Manual clan registration remains available.",
    };
  }

  const tag = normalizeCocTag(rawTag);
  if (!tag) {
    return { configured: true, error: "Invalid Clash of Clans clan tag." };
  }

  const res = await fetch(
    `https://api.clashofclans.com/v1/clans/${encodeURIComponent(tag)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const text = await res.text();
    return {
      configured: true,
      error: `Clash of Clans API returned ${res.status}: ${text.slice(0, 140)}`,
    };
  }

  const data = await res.json();
  return {
    configured: true,
    clan: {
      tag: data.tag,
      name: data.name,
      description: data.description || "",
      clanLevel: data.clanLevel || 1,
      warLeague: data.warLeague?.name || "Unranked",
      members: data.members || 0,
      badgeUrl: data.badgeUrls?.medium,
      memberList: (data.memberList || []).map(
        (m: {
          tag: string;
          name: string;
          townHallLevel?: number;
          role?: string;
        }) => ({
          tag: m.tag,
          name: m.name,
          townHallLevel: m.townHallLevel || 14,
          role: mapRole(m.role || "member"),
        })
      ),
    },
  };
}

export async function fetchOfficialCocPlayer(
  rawTag: string
): Promise<CocApiPlayerResult> {
  const token = process.env.COC_API_TOKEN;
  if (!token) {
    return {
      configured: false,
      error:
        "COC_API_TOKEN is not configured on the server. Manual player profile registration remains available.",
    };
  }

  const tag = normalizeCocTag(rawTag);
  if (!tag) {
    return { configured: true, error: "Invalid Clash of Clans player tag." };
  }

  const res = await fetch(
    `https://api.clashofclans.com/v1/players/${encodeURIComponent(tag)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const text = await res.text();
    return {
      configured: true,
      error: `Clash of Clans API returned ${res.status}: ${text.slice(0, 140)}`,
    };
  }

  const data = await res.json();
  return {
    configured: true,
    player: {
      tag: data.tag,
      name: data.name,
      townHallLevel: data.townHallLevel || 14,
      trophies: data.trophies || 0,
      warStars: data.warStars || 0,
      clanTag: data.clan?.tag,
      clanName: data.clan?.name,
    },
  };
}
