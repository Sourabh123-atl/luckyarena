import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type {
  FraudDetectionEvent,
  PlatformStore,
  SecuritySessionRecord,
} from "../types";

export const SECURITY_SESSION_COOKIE = "luckyarena_sec_sid";

function getSessionKeySecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "luckyarena-sec-session-key-v1"
  );
}

export function generateFirstPartySessionKey(): string {
  return randomBytes(24).toString("hex");
}

export function signSessionKeyCookie(sessionKey: string): string {
  const sig = createHmac("sha256", getSessionKeySecret())
    .update(sessionKey)
    .digest("base64url");
  return `${sessionKey}.${sig}`;
}

export function verifySessionKeyCookie(raw: string | undefined): string | null {
  if (!raw) return null;
  const [sessionKey, sig] = raw.split(".");
  if (!sessionKey || !sig) return null;
  const expected = createHmac("sha256", getSessionKeySecret())
    .update(sessionKey)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return sessionKey;
}

export async function getOrCreateSessionKeyFromCookies(): Promise<{
  sessionKey: string;
  isNew: boolean;
}> {
  const store = await cookies();
  const existing = verifySessionKeyCookie(
    store.get(SECURITY_SESSION_COOKIE)?.value
  );
  if (existing) return { sessionKey: existing, isNew: false };
  return { sessionKey: generateFirstPartySessionKey(), isNew: true };
}

/**
 * Extracts coarse browser + OS family without covert fingerprinting, IMEI, or MAC collection.
 */
export function parseUserAgentFamily(ua: string | null): string {
  if (!ua) return "Browser";
  const browser = /Edg\//i.test(ua)
    ? "Edge"
    : /Chrome\//i.test(ua)
    ? "Chrome"
    : /Firefox\//i.test(ua)
    ? "Firefox"
    : /Safari\//i.test(ua)
    ? "Safari"
    : "Browser";
  const os = /Windows/i.test(ua)
    ? "Windows"
    : /Android/i.test(ua)
    ? "Android"
    : /iPhone|iPad|iOS/i.test(ua)
    ? "iOS"
    : /Mac OS/i.test(ua)
    ? "macOS"
    : /Linux/i.test(ua)
    ? "Linux"
    : "Device";
  return `${browser} · ${os}`;
}

export interface SessionActivityResult {
  session: SecuritySessionRecord;
  revoked: boolean;
  events: FraudDetectionEvent[];
}

export function recordSessionActivity(
  store: PlatformStore,
  params: {
    sessionKey: string;
    userId: string;
    userAgentFamily: string;
    ipHash: string;
    networkBucket: string;
    nowMs?: number;
  }
): SessionActivityResult {
  const nowIso = new Date(params.nowMs ?? Date.now()).toISOString();
  if (!store.securitySessions) store.securitySessions = [];

  let record = store.securitySessions.find(
    (s) => s.sessionKey === params.sessionKey && s.userId === params.userId
  );

  // Check if this browser session token was previously used by OTHER LuckyArena users
  const otherUsersOnSameSession = store.securitySessions
    .filter((s) => s.sessionKey === params.sessionKey && s.userId !== params.userId)
    .map((s) => s.userId);

  if (record?.isRevoked) {
    return { session: record, revoked: true, events: [] };
  }

  const allSeenUsers = Array.from(
    new Set([...otherUsersOnSameSession, params.userId])
  );

  if (!record) {
    record = {
      id: `sess-${randomUUID().slice(0, 8)}`,
      sessionKey: params.sessionKey,
      userId: params.userId,
      userAgentFamily: params.userAgentFamily,
      createdIpHash: params.ipHash,
      lastIpHash: params.ipHash,
      networkBucket: params.networkBucket,
      accountIdsSeen: allSeenUsers,
      switchedAccountsCount: Math.max(0, allSeenUsers.length - 1),
      isRevoked: false,
      lastActiveAt: nowIso,
      createdAt: nowIso,
    };
    store.securitySessions.unshift(record);
  } else {
    record.lastIpHash = params.ipHash;
    record.networkBucket = params.networkBucket;
    record.userAgentFamily = params.userAgentFamily;
    record.accountIdsSeen = Array.from(
      new Set([...record.accountIdsSeen, ...allSeenUsers])
    );
    record.switchedAccountsCount = Math.max(0, record.accountIdsSeen.length - 1);
    record.lastActiveAt = nowIso;
  }

  // Keep other records synced on accountIdsSeen
  for (const s of store.securitySessions) {
    if (s.sessionKey === params.sessionKey) {
      s.accountIdsSeen = record.accountIdsSeen;
      s.switchedAccountsCount = record.switchedAccountsCount;
    }
  }

  if (store.securitySessions.length > 400) {
    store.securitySessions = store.securitySessions.slice(0, 400);
  }

  const events: FraudDetectionEvent[] = [];
  if (record.switchedAccountsCount >= 1) {
    events.push({
      id: `fev-${randomUUID().slice(0, 8)}`,
      userId: params.userId,
      sessionId: record.id,
      ruleId: "SESS_MULTI_ACCOUNT_SWITCH",
      signalType: "session_reuse",
      severity: record.switchedAccountsCount >= 2 ? "HIGH" : "MEDIUM",
      scoreDelta: record.switchedAccountsCount >= 2 ? 30 : 25,
      isWeakSignal: true,
      explanation: `Session shared across ${record.accountIdsSeen.length} accounts. Shared devices are allowed cleanly unless paired with duplicate entries.`,
      evidence: {
        sessionId: record.id,
        accountCount: record.accountIdsSeen.length,
      },
      createdAt: nowIso,
    });
  }

  return { session: record, revoked: false, events };
}

export function revokeUserSession(
  store: PlatformStore,
  params: { userId: string; sessionId?: string; revokeAllExceptKey?: string }
): number {
  if (!store.securitySessions) return 0;
  const nowIso = new Date().toISOString();
  let count = 0;

  for (const s of store.securitySessions) {
    if (s.userId !== params.userId || s.isRevoked) continue;
    const matchTarget =
      (params.sessionId && s.id === params.sessionId) ||
      (params.revokeAllExceptKey && s.sessionKey !== params.revokeAllExceptKey);
    if (matchTarget) {
      s.isRevoked = true;
      s.revokedAt = nowIso;
      count += 1;
    }
  }
  return count;
}
