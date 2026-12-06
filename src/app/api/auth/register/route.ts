import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import {
  SESSION_COOKIE_NAME,
  hashPassword,
  signSessionToken,
} from "@/lib/auth";
import {
  SECURITY_SESSION_COOKIE,
  getOrCreateSessionKeyFromCookies,
  parseUserAgentFamily,
  recordSessionActivity,
  signSessionKeyCookie,
} from "@/lib/security/session-security";
import {
  analyzeAndRecordNetworkRisk,
  extractRequestNetworkContext,
} from "@/lib/security/network-risk";
import {
  checkRateLimit,
  verifyCaptchaResponse,
} from "@/lib/security/captcha-and-ratelimit";
import {
  appendAuditLog,
  appendSecurityAuditLog,
  readStore,
  writeStore,
} from "@/lib/store";
import type { UserProfile } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = String(body?.username || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "");
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    const displayName = String(body?.displayName || username).trim();

    if (!username || !email || password.length < 8) {
      return NextResponse.json(
        {
          error:
            "Provide a valid username, email, and password (minimum 8 characters).",
        },
        { status: 400 }
      );
    }

    const netCtx = extractRequestNetworkContext(request);
    const rate = checkRateLimit(
      `register:${netCtx.networkBucket}`,
      6,
      15 * 60 * 1000
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many registration attempts from this network. Retry in ${rate.retryAfterSeconds}s.`,
        },
        { status: 429 }
      );
    }

    let captchaVerifiedAt: string | undefined;
    if (body?.captchaToken || body?.captchaAnswer || body?.turnstileToken) {
      const cap = await verifyCaptchaResponse({
        subjectKey: netCtx.networkBucket,
        challengeToken: body?.captchaToken,
        answer: body?.captchaAnswer,
        turnstileToken: body?.turnstileToken,
      });
      if (!cap.ok) {
        return NextResponse.json({ error: cap.error }, { status: 400 });
      }
      captchaVerifiedAt = new Date().toISOString();
    }

    const store = await readStore();
    if (
      store.users.some(
        (u) => u.email.toLowerCase() === email || u.username === username
      )
    ) {
      return NextResponse.json(
        { error: "An account with that email or username already exists." },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    const newUser: UserProfile = {
      id: `usr-${randomUUID().slice(0, 8)}`,
      username,
      displayName: displayName || username,
      email,
      passwordHash: hashPassword(password),
      bio: "LuckyArena Player & Creator",
      role: "user",
      // Newly registered accounts must verify email to reach Basic verification
      isVerified: false,
      planTier: "free",
      createdAt: nowIso,
    };

    store.users.push(newUser);
    if (!store.participantVerifications) store.participantVerifications = [];
    store.participantVerifications.push({
      userId: newUser.id,
      level: "none",
      emailVerified: false,
      captchaVerifiedAt,
      phoneVerified: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    const { sessionKey } = await getOrCreateSessionKeyFromCookies();
    const sessResult = recordSessionActivity(store, {
      sessionKey,
      userId: newUser.id,
      userAgentFamily: parseUserAgentFamily(request.headers.get("user-agent")),
      ipHash: netCtx.ipHash,
      networkBucket: netCtx.networkBucket,
    });

    const netResult = analyzeAndRecordNetworkRisk(store, {
      userId: newUser.id,
      sessionId: sessResult.session.id,
      networkContext: netCtx,
      eventType: "register",
    });

    const allEvents = [...sessResult.events, ...netResult.events];
    if (allEvents.length > 0) {
      if (!store.fraudDetectionEvents) store.fraudDetectionEvents = [];
      store.fraudDetectionEvents.unshift(...allEvents);
    }

    await appendAuditLog(store, {
      actor: newUser.username,
      action: "USER_REGISTERED",
      entityType: "user",
      entityId: newUser.id,
      summary: `Registered account @${newUser.username} (${newUser.email}). Email verification pending.`,
    });

    appendSecurityAuditLog(store, {
      actorUserId: newUser.id,
      actorUsername: newUser.username,
      actorRole: newUser.role,
      action: "ACCOUNT_REGISTERED",
      targetType: "user",
      targetId: newUser.id,
      metadata: {
        sessionId: sessResult.session.id,
        networkSignals: allEvents.length,
        captchaVerified: Boolean(captchaVerifiedAt),
      },
    });

    await writeStore(store);

    const token = signSessionToken({
      userId: newUser.id,
      role: newUser.role,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    const safeUser = { ...newUser, passwordHash: undefined };
    const response = NextResponse.json(
      {
        user: safeUser,
        verificationRequired: true,
        securitySignals: allEvents.map((e) => e.ruleId),
      },
      { status: 201 }
    );
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    response.cookies.set(
      SECURITY_SESSION_COOKIE,
      signSessionKeyCookie(sessionKey),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 30 * 24 * 60 * 60,
      }
    );
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed." },
      { status: 500 }
    );
  }
}
