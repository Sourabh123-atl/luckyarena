import { createHmac, randomUUID } from "node:crypto";
import type {
  FraudDetectionEvent,
  ParticipantNetworkEvent,
  PlatformStore,
} from "../types";

export interface NetworkContext {
  ipHash: string;
  networkBucket: string;
  countryCode?: string;
  isVpnOrProxySuspected: boolean;
  intelProviderStatus: "configured" | "unavailable";
  forwardedChainCount: number;
}

function getPrivacySalt(): string {
  return (
    process.env.SECURITY_HASH_SALT ||
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "luckyarena-privacy-network-salt-v1"
  );
}

/**
 * Privacy-minimized HMAC hash of an IP address so raw IPs are not stored.
 */
export function hashIpAddress(ip: string): string {
  return createHmac("sha256", getPrivacySalt())
    .update(ip.trim())
    .digest("hex")
    .slice(0, 24);
}

/**
 * Coarsens an IP to its /24 (IPv4) or /48 (IPv6) bucket before hashing so
 * dynamic household/mobile IPs can still be correlated weakly without storing raw PII.
 */
export function deriveNetworkBucket(ip: string): string {
  const clean = ip.trim();
  let prefix = clean;
  if (clean.includes(".") && !clean.includes(":")) {
    const parts = clean.split(".");
    if (parts.length === 4) {
      prefix = `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
    }
  } else if (clean.includes(":")) {
    const parts = clean.split(":").slice(0, 3);
    prefix = `${parts.join(":")}::/48`;
  }
  return createHmac("sha256", getPrivacySalt())
    .update(prefix)
    .digest("hex")
    .slice(0, 20);
}

export function extractRequestNetworkContext(request: Request): NetworkContext {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  const realIp = request.headers.get("x-real-ip") || "";
  const chain = forwarded
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const clientIp = chain[0] || realIp.trim() || "127.0.0.1";
  const countryCode =
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    undefined;

  const viaHeader = request.headers.get("via") || "";
  const explicitVpnHeader = request.headers.get("x-vpn-risk") === "1";
  const hasIntelProvider = Boolean(process.env.IP_INTEL_API_KEY);

  // Weak heuristic indicator only — never used alone for permanent bans
  const isVpnOrProxySuspected = Boolean(
    explicitVpnHeader || chain.length > 2 || /tor|proxy/i.test(viaHeader)
  );

  return {
    ipHash: hashIpAddress(clientIp),
    networkBucket: deriveNetworkBucket(clientIp),
    countryCode,
    isVpnOrProxySuspected,
    intelProviderStatus: hasIntelProvider ? "configured" : "unavailable",
    forwardedChainCount: chain.length,
  };
}

export interface NetworkRiskAnalysis {
  events: FraudDetectionEvent[];
  repeatedBucketCount: number;
  unusualNetworkSwitch: boolean;
  isVpnOrProxySuspected: boolean;
}

/**
 * Records a privacy-respecting network telemetry event and emits weak risk signals.
 * Shared Wi-Fi / schools / families / VPN never trigger automatic permanent bans.
 */
export function analyzeAndRecordNetworkRisk(
  store: PlatformStore,
  params: {
    userId?: string;
    sessionId?: string;
    networkContext: NetworkContext;
    eventType: ParticipantNetworkEvent["eventType"];
    nowMs?: number;
  }
): NetworkRiskAnalysis {
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  if (!store.participantNetworkEvents) store.participantNetworkEvents = [];

  const newEvent: ParticipantNetworkEvent = {
    id: `net-${randomUUID().slice(0, 8)}`,
    userId: params.userId,
    sessionId: params.sessionId,
    ipHash: params.networkContext.ipHash,
    networkBucket: params.networkContext.networkBucket,
    countryCode: params.networkContext.countryCode,
    isVpnOrProxySuspected: params.networkContext.isVpnOrProxySuspected,
    intelProviderStatus: params.networkContext.intelProviderStatus,
    eventType: params.eventType,
    createdAt: nowIso,
  };
  store.participantNetworkEvents.unshift(newEvent);
  if (store.participantNetworkEvents.length > 600) {
    store.participantNetworkEvents = store.participantNetworkEvents.slice(0, 600);
  }

  const thirtyMinsAgo = nowMs - 30 * 60 * 1000;
  const recentBucketEvents = store.participantNetworkEvents.filter(
    (e) =>
      e.networkBucket === params.networkContext.networkBucket &&
      new Date(e.createdAt).getTime() >= thirtyMinsAgo
  );

  const recentRegistrationsOnBucket = recentBucketEvents.filter(
    (e) => e.eventType === "register"
  );

  let unusualNetworkSwitch = false;
  if (params.userId) {
    const userRecentEvents = store.participantNetworkEvents.filter(
      (e) =>
        e.userId === params.userId &&
        new Date(e.createdAt).getTime() >= nowMs - 20 * 60 * 1000
    );
    const distinctBuckets = new Set(userRecentEvents.map((e) => e.networkBucket));
    const distinctCountries = new Set(
      userRecentEvents.map((e) => e.countryCode).filter(Boolean)
    );
    if (distinctBuckets.size >= 3 || distinctCountries.size >= 2) {
      unusualNetworkSwitch = true;
    }
  }

  const detected: FraudDetectionEvent[] = [];

  if (recentRegistrationsOnBucket.length >= 3) {
    detected.push({
      id: `fev-${randomUUID().slice(0, 8)}`,
      userId: params.userId,
      sessionId: params.sessionId,
      ruleId: "NET_EXCESSIVE_REGISTRATIONS",
      signalType: "network_velocity",
      severity: "MEDIUM",
      scoreDelta: 20,
      isWeakSignal: true,
      explanation: `${recentRegistrationsOnBucket.length} registrations observed from the same network subnet in 30m (shared Wi-Fi/family accounted for; weak signal only).`,
      evidence: {
        networkBucket: params.networkContext.networkBucket,
        count: recentRegistrationsOnBucket.length,
      },
      createdAt: nowIso,
    });
  } else if (recentBucketEvents.length >= 6) {
    detected.push({
      id: `fev-${randomUUID().slice(0, 8)}`,
      userId: params.userId,
      sessionId: params.sessionId,
      ruleId: "NET_REPEATED_ACTIVITY",
      signalType: "network_repeat",
      severity: "LOW",
      scoreDelta: 15,
      isWeakSignal: true,
      explanation: `Elevated activity from one network bucket (${recentBucketEvents.length} events/30m). Weak signal only.`,
      evidence: { networkBucket: params.networkContext.networkBucket },
      createdAt: nowIso,
    });
  }

  if (unusualNetworkSwitch) {
    detected.push({
      id: `fev-${randomUUID().slice(0, 8)}`,
      userId: params.userId,
      sessionId: params.sessionId,
      ruleId: "NET_UNUSUAL_SWITCH",
      signalType: "network_switch",
      severity: "LOW",
      scoreDelta: 10,
      isWeakSignal: true,
      explanation:
        "Account switched network subnets rapidly; historical account risk records remain preserved regardless of IP changes.",
      evidence: { userId: params.userId },
      createdAt: nowIso,
    });
  }

  if (params.networkContext.isVpnOrProxySuspected) {
    detected.push({
      id: `fev-${randomUUID().slice(0, 8)}`,
      userId: params.userId,
      sessionId: params.sessionId,
      ruleId: "NET_VPN_PROXY_RISK",
      signalType: "vpn_proxy_risk",
      severity: "LOW",
      scoreDelta: 15,
      isWeakSignal: true,
      explanation:
        "Proxy/VPN routing indicator detected (weak signal only; VPN users are never permanently banned automatically).",
      evidence: {
        intelProviderStatus: params.networkContext.intelProviderStatus,
        forwardedChainCount: params.networkContext.forwardedChainCount,
      },
      createdAt: nowIso,
    });
  }

  return {
    events: detected,
    repeatedBucketCount: recentBucketEvents.length,
    unusualNetworkSwitch,
    isVpnOrProxySuspected: params.networkContext.isVpnOrProxySuspected,
  };
}
