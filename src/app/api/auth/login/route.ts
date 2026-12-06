import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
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
import { checkRateLimit } from "@/lib/security/captcha-and-ratelimit";
import { appendSecurityAuditLog, readStore, writeStore } from "@/lib/store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const netCtx = extractRequestNetworkContext(request);
    const rate = checkRateLimit(
      `login:${netCtx.networkBucket}:${email}`,
      10,
      10 * 60 * 1000
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many sign-in attempts. Please wait ${rate.retryAfterSeconds}s.`,
        },
        { status: 429 }
      );
    }

    const store = await readStore();
    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }
    if (user.isSuspended) {
      return NextResponse.json(
        {
          error:
            "This account is suspended due to confirmed abuse. Submit a support appeal if you believe this is an error.",
        },
        { status: 403 }
      );
    }

    if (user.passwordHash) {
      if (!verifyPassword(password, user.passwordHash)) {
        return NextResponse.json(
          { error: "Invalid email or password." },
          { status: 401 }
        );
      }
    } else if (password.length < 6) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const { sessionKey } = await getOrCreateSessionKeyFromCookies();
    const sessResult = recordSessionActivity(store, {
      sessionKey,
      userId: user.id,
      userAgentFamily: parseUserAgentFamily(request.headers.get("user-agent")),
      ipHash: netCtx.ipHash,
      networkBucket: netCtx.networkBucket,
    });

    if (sessResult.revoked) {
      return NextResponse.json(
        {
          error:
            "This session was revoked by the account holder. Please clear cookies or open a fresh session.",
        },
        { status: 401 }
      );
    }

    const netResult = analyzeAndRecordNetworkRisk(store, {
      userId: user.id,
      sessionId: sessResult.session.id,
      networkContext: netCtx,
      eventType: "login",
    });

    const events = [...sessResult.events, ...netResult.events];
    if (events.length > 0) {
      if (!store.fraudDetectionEvents) store.fraudDetectionEvents = [];
      store.fraudDetectionEvents.unshift(...events);
      appendSecurityAuditLog(store, {
        actorUserId: user.id,
        actorUsername: user.username,
        actorRole: user.role,
        action: "LOGIN_SECURITY_SIGNAL",
        targetType: "session",
        targetId: sessResult.session.id,
        metadata: { signals: events.map((e) => e.ruleId) },
      });
    }
    await writeStore(store);

    const token = signSessionToken({
      userId: user.id,
      role: user.role,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    const safeUser = { ...user, passwordHash: undefined };
    const response = NextResponse.json({
      user: safeUser,
      sessionId: sessResult.session.id,
      sharedSessionNotice:
        sessResult.session.switchedAccountsCount >= 1
          ? "Shared browser session detected; security checks remain active without penalizing genuine shared devices."
          : undefined,
    });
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
      { error: err instanceof Error ? err.message : "Login failed." },
      { status: 500 }
    );
  }
}
