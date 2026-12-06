import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";

interface RateBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateBucket>();
const usedCaptchaNonces = new Set<string>();
const captchaFailureTracker = new Map<string, number>();

function getCaptchaSecret(): string {
  return (
    process.env.CAPTCHA_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "luckyarena-captcha-signing-key-v1"
  );
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  recentCount: number;
}

/**
 * Server-side sliding-window rate limiter keyed by account and/or network bucket.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs: number = Date.now()
): RateLimitResult {
  const bucket = rateBuckets.get(key) || { timestamps: [] };
  const cutoff = nowMs - windowMs;
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );
    rateBuckets.set(key, bucket);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      recentCount: bucket.timestamps.length,
    };
  }

  bucket.timestamps.push(nowMs);
  rateBuckets.set(key, bucket);

  if (rateBuckets.size > 2000) {
    for (const [k, b] of rateBuckets.entries()) {
      if (b.timestamps.every((t) => t <= cutoff)) rateBuckets.delete(k);
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
    retryAfterSeconds: 0,
    recentCount: bucket.timestamps.length,
  };
}

export function resetRateLimitsForTest(): void {
  rateBuckets.clear();
  usedCaptchaNonces.clear();
  captchaFailureTracker.clear();
}

export interface CaptchaChallenge {
  challengeId: string;
  prompt: string;
  challengeToken: string;
  expiresAt: string;
  turnstileSiteKey?: string;
}

export function createCaptchaChallenge(nowMs: number = Date.now()): CaptchaChallenge {
  const a = randomInt(4, 18);
  const b = randomInt(2, 12);
  const answer = String(a + b);
  const challengeId = `cap-${randomUUID().slice(0, 10)}`;
  const exp = nowMs + 5 * 60 * 1000;
  const answerHash = createHmac("sha256", getCaptchaSecret())
    .update(`${challengeId}:${answer}`)
    .digest("hex");

  const payload = Buffer.from(
    JSON.stringify({ id: challengeId, h: answerHash, iat: nowMs, exp })
  ).toString("base64url");
  const sig = createHmac("sha256", getCaptchaSecret())
    .update(payload)
    .digest("base64url");

  return {
    challengeId,
    prompt: `Security Check: What is ${a} + ${b}?`,
    challengeToken: `${payload}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
    turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
  };
}

export interface CaptchaVerificationResult {
  ok: boolean;
  error?: string;
  provider: "turnstile" | "first_party_hmac";
  failureCountForSubject: number;
}

export async function verifyCaptchaResponse(params: {
  subjectKey: string;
  challengeToken?: string;
  answer?: string;
  turnstileToken?: string;
  minSolveMs?: number;
  nowMs?: number;
}): Promise<CaptchaVerificationResult> {
  const nowMs = params.nowMs ?? Date.now();
  const minSolveMs = params.minSolveMs ?? 300;

  // Optional Cloudflare Turnstile integration when TURNSTILE_SECRET_KEY is configured
  if (params.turnstileToken && process.env.TURNSTILE_SECRET_KEY) {
    try {
      const form = new URLSearchParams({
        secret: process.env.TURNSTILE_SECRET_KEY,
        response: params.turnstileToken,
      });
      const res = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        { method: "POST", body: form, cache: "no-store" }
      );
      const data = (await res.json()) as { success?: boolean };
      if (data.success) {
        captchaFailureTracker.delete(params.subjectKey);
        return { ok: true, provider: "turnstile", failureCountForSubject: 0 };
      }
    } catch {
      // Fall through to failure recording
    }
    const fails = (captchaFailureTracker.get(params.subjectKey) || 0) + 1;
    captchaFailureTracker.set(params.subjectKey, fails);
    return {
      ok: false,
      provider: "turnstile",
      error: "CAPTCHA verification failed. Please retry the challenge.",
      failureCountForSubject: fails,
    };
  }

  const token = String(params.challengeToken || "");
  const answer = String(params.answer || "").trim();
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig || !answer) {
    const fails = (captchaFailureTracker.get(params.subjectKey) || 0) + 1;
    captchaFailureTracker.set(params.subjectKey, fails);
    return {
      ok: false,
      provider: "first_party_hmac",
      error: "Please solve the CAPTCHA security challenge.",
      failureCountForSubject: fails,
    };
  }

  const expectedSig = createHmac("sha256", getCaptchaSecret())
    .update(payloadB64)
    .digest("base64url");
  const aBuf = Buffer.from(sig);
  const bBuf = Buffer.from(expectedSig);
  if (aBuf.length !== bBuf.length || !timingSafeEqual(aBuf, bBuf)) {
    const fails = (captchaFailureTracker.get(params.subjectKey) || 0) + 1;
    captchaFailureTracker.set(params.subjectKey, fails);
    return {
      ok: false,
      provider: "first_party_hmac",
      error: "Invalid CAPTCHA token signature.",
      failureCountForSubject: fails,
    };
  }

  let parsed: { id: string; h: string; iat: number; exp: number };
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf-8"));
  } catch {
    const fails = (captchaFailureTracker.get(params.subjectKey) || 0) + 1;
    captchaFailureTracker.set(params.subjectKey, fails);
    return {
      ok: false,
      provider: "first_party_hmac",
      error: "Malformed CAPTCHA challenge.",
      failureCountForSubject: fails,
    };
  }

  if (parsed.exp < nowMs || usedCaptchaNonces.has(parsed.id)) {
    const fails = (captchaFailureTracker.get(params.subjectKey) || 0) + 1;
    captchaFailureTracker.set(params.subjectKey, fails);
    return {
      ok: false,
      provider: "first_party_hmac",
      error: "CAPTCHA expired or already used. Please refresh challenge.",
      failureCountForSubject: fails,
    };
  }

  if (nowMs - parsed.iat < minSolveMs) {
    const fails = (captchaFailureTracker.get(params.subjectKey) || 0) + 1;
    captchaFailureTracker.set(params.subjectKey, fails);
    return {
      ok: false,
      provider: "first_party_hmac",
      error: "Automated submission detected. Please wait a moment and solve again.",
      failureCountForSubject: fails,
    };
  }

  const providedHash = createHmac("sha256", getCaptchaSecret())
    .update(`${parsed.id}:${answer}`)
    .digest("hex");
  const hA = Buffer.from(providedHash);
  const hB = Buffer.from(parsed.h);
  if (hA.length !== hB.length || !timingSafeEqual(hA, hB)) {
    const fails = (captchaFailureTracker.get(params.subjectKey) || 0) + 1;
    captchaFailureTracker.set(params.subjectKey, fails);
    return {
      ok: false,
      provider: "first_party_hmac",
      error: "Incorrect CAPTCHA answer. Genuine users can retry cleanly.",
      failureCountForSubject: fails,
    };
  }

  usedCaptchaNonces.add(parsed.id);
  if (usedCaptchaNonces.size > 2000) usedCaptchaNonces.clear();
  captchaFailureTracker.delete(params.subjectKey);

  return {
    ok: true,
    provider: "first_party_hmac",
    failureCountForSubject: 0,
  };
}

export function getCaptchaFailureCount(subjectKey: string): number {
  return captchaFailureTracker.get(subjectKey) || 0;
}
