import { NextResponse } from "next/server";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { getSessionFromCookies } from "@/lib/auth";
import { checkRateLimit } from "@/lib/security/captcha-and-ratelimit";
import { extractRequestNetworkContext } from "@/lib/security/network-risk";
import {
  checkEligibilityRequirements,
  getOrCreateVerification,
} from "@/lib/security/risk-engine";
import { resolveAuthenticatedUser } from "@/lib/supabase/sync-user";
import { appendSecurityAuditLog, readStore, writeStore } from "@/lib/store";

function hashOtp(userId: string, code: string): string {
  const secret =
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "luckyarena-otp-hmac-key-v1";
  return createHmac("sha256", secret)
    .update(`${userId}:${code.trim()}`)
    .digest("hex");
}

function safeCompareHex(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export async function GET() {
  const session = await getSessionFromCookies();
  const store = await readStore();
  const defaultRules = store.defaultGiveawayRules!;

  const emailProviderConfigured = Boolean(process.env.RESEND_API_KEY);
  const smsProviderConfigured = Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER
  );

  if (!session?.userId) {
    return NextResponse.json({
      authenticated: false,
      user: null,
      verification: null,
      connectedAccounts: [],
      rules: defaultRules,
      eligibility: {
        eligible: false,
        reasons: ["Sign in to verify your account before entering giveaways."],
      },
      providers: {
        emailConfigured: emailProviderConfigured,
        smsConfigured: smsProviderConfigured,
        captchaProvider: process.env.TURNSTILE_SECRET_KEY
          ? "turnstile"
          : "first_party_hmac",
      },
    });
  }

  const user = await resolveAuthenticatedUser(store, session.userId);
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null });
  }

  const verification = getOrCreateVerification(store, user.id);
  const connectedAccounts = store.connectedAccounts.filter(
    (a) => a.userId === user.id
  );
  const openCases = (store.fraudReviewCases || []).filter(
    (c) =>
      c.userId === user.id &&
      (c.status === "open" ||
        c.status === "additional_verification_requested" ||
        c.status === "appealed")
  );
  const latestRisk = (store.fraudRiskScores || []).find(
    (r) => r.userId === user.id
  );
  const eligibility = checkEligibilityRequirements(store, {
    userId: user.id,
    rules: defaultRules,
  });

  const accountAgeHours = Math.max(
    0,
    Math.floor(
      (Date.now() - new Date(user.createdAt).getTime()) / (1000 * 60 * 60)
    )
  );

  return NextResponse.json({
    authenticated: true,
    user: {
      ...user,
      passwordHash: undefined,
      accountAgeHours,
    },
    verification: {
      ...verification,
      pendingEmailCodeHash: undefined,
      pendingPhoneOtpHash: undefined,
    },
    connectedAccounts,
    openCases,
    latestRiskScore: latestRisk || null,
    rules: defaultRules,
    eligibility,
    providers: {
      emailConfigured: emailProviderConfigured,
      smsConfigured: smsProviderConfigured,
      captchaProvider: process.env.TURNSTILE_SECRET_KEY
        ? "turnstile"
        : "first_party_hmac",
    },
  });
}

export async function POST(request: Request) {
  try {
    const session = await getSessionFromCookies();
    if (!session?.userId) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const netCtx = extractRequestNetworkContext(request);
    const rate = checkRateLimit(
      `verify:${session.userId}:${netCtx.networkBucket}`,
      8,
      10 * 60 * 1000
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many verification requests. Please wait ${rate.retryAfterSeconds}s.`,
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const action = String(body?.action || "");
    const store = await readStore();
    const user = await resolveAuthenticatedUser(store, session.userId);
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const v = getOrCreateVerification(store, user.id);
    const nowIso = new Date().toISOString();

    if (action === "request_email_code") {
      const code = String(randomInt(100000, 999999));
      v.pendingEmailCodeHash = hashOtp(user.id, code);
      v.updatedAt = nowIso;

      if (process.env.RESEND_API_KEY) {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: process.env.EMAIL_FROM || "LuckyArena <onboarding@resend.dev>",
            to: user.email,
            subject: "LuckyArena Email Verification Code",
            text: `Your LuckyArena verification code is ${code}. It expires in 10 minutes.`,
          }),
        });
        if (!res.ok) {
          const errJson = await res.json().catch(() => null);
          return NextResponse.json(
            {
              error:
                (errJson && typeof errJson.message === "string" && errJson.message) ||
                "Email provider returned an error while sending verification code.",
            },
            { status: 502 }
          );
        }
        await writeStore(store);
        return NextResponse.json({
          ok: true,
          delivery: "sent_via_provider",
          message: `Verification code sent to ${user.email}.`,
        });
      }

      // Honest behavior when RESEND_API_KEY is not configured
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json(
          {
            ok: false,
            providerConfigured: false,
            error:
              "Email delivery provider (RESEND_API_KEY) is not configured on this server. Verification email delivery is unavailable until configured.",
          },
          { status: 503 }
        );
      }

      await writeStore(store);
      return NextResponse.json({
        ok: true,
        delivery: "dev_sandbox",
        devPreviewCode: code,
        message:
          "Development mode (no RESEND_API_KEY set): use this timed verification code to test Basic email verification.",
      });
    }

    if (action === "confirm_email_code") {
      const code = String(body?.code || "").trim();
      if (!v.pendingEmailCodeHash || !code) {
        return NextResponse.json(
          { error: "Request an email verification code first." },
          { status: 400 }
        );
      }
      if (!safeCompareHex(hashOtp(user.id, code), v.pendingEmailCodeHash)) {
        return NextResponse.json(
          { error: "Invalid email verification code." },
          { status: 400 }
        );
      }
      v.emailVerified = true;
      v.emailVerifiedAt = nowIso;
      v.pendingEmailCodeHash = undefined;
      if (v.phoneVerified) v.level = "high_security";
      else if (v.captchaVerifiedAt) v.level = "standard";
      else v.level = "basic";
      v.updatedAt = nowIso;
      user.isVerified = true;

      appendSecurityAuditLog(store, {
        actorUserId: user.id,
        actorUsername: user.username,
        actorRole: user.role,
        action: "EMAIL_VERIFIED",
        targetType: "participant_verification",
        targetId: user.id,
        metadata: { level: v.level },
      });
      await writeStore(store);

      return NextResponse.json({
        ok: true,
        verification: { ...v, pendingEmailCodeHash: undefined, pendingPhoneOtpHash: undefined },
      });
    }

    if (action === "request_phone_otp") {
      const phone = String(body?.phone || "").trim();
      const digits = phone.replace(/[^\d+]/g, "");
      if (digits.length < 10 || digits.length > 16) {
        return NextResponse.json(
          { error: "Enter a valid phone number with country code (e.g. +91...)." },
          { status: 400 }
        );
      }

      const sid = process.env.TWILIO_ACCOUNT_SID;
      const auth = process.env.TWILIO_AUTH_TOKEN;
      const from = process.env.TWILIO_FROM_NUMBER;

      if (!sid || !auth || !from) {
        return NextResponse.json(
          {
            ok: false,
            providerConfigured: false,
            status: "unavailable",
            error:
              "Phone OTP SMS provider (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER) is not configured on this server. High-Security phone OTP is marked unavailable until configured.",
          },
          { status: 503 }
        );
      }

      const otp = String(randomInt(100000, 999999));
      v.phoneMasked = `${digits.slice(0, 3)}****${digits.slice(-3)}`;
      v.pendingPhoneOtpHash = hashOtp(user.id, otp);
      v.pendingPhoneOtpExpiresAt = new Date(
        Date.now() + 10 * 60 * 1000
      ).toISOString();
      v.updatedAt = nowIso;

      const twilioBody = new URLSearchParams({
        To: digits,
        From: from,
        Body: `LuckyArena Security OTP: ${otp}. Expires in 10 minutes.`,
      });
      const twRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
          sid
        )}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${Buffer.from(`${sid}:${auth}`).toString(
              "base64"
            )}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: twilioBody.toString(),
        }
      );

      if (!twRes.ok) {
        return NextResponse.json(
          { error: "SMS provider rejected OTP dispatch." },
          { status: 502 }
        );
      }

      await writeStore(store);
      return NextResponse.json({
        ok: true,
        phoneMasked: v.phoneMasked,
        message: `OTP sent to ${v.phoneMasked}.`,
      });
    }

    if (action === "confirm_phone_otp") {
      const code = String(body?.code || "").trim();
      if (
        !v.pendingPhoneOtpHash ||
        !v.pendingPhoneOtpExpiresAt ||
        Date.now() > new Date(v.pendingPhoneOtpExpiresAt).getTime()
      ) {
        return NextResponse.json(
          { error: "OTP expired or not requested." },
          { status: 400 }
        );
      }
      if (!safeCompareHex(hashOtp(user.id, code), v.pendingPhoneOtpHash)) {
        return NextResponse.json(
          { error: "Invalid phone OTP code." },
          { status: 400 }
        );
      }

      v.phoneVerified = true;
      v.phoneVerifiedAt = nowIso;
      v.pendingPhoneOtpHash = undefined;
      v.pendingPhoneOtpExpiresAt = undefined;
      v.level = v.emailVerified ? "high_security" : v.level;
      v.updatedAt = nowIso;

      appendSecurityAuditLog(store, {
        actorUserId: user.id,
        actorUsername: user.username,
        actorRole: user.role,
        action: "PHONE_OTP_VERIFIED",
        targetType: "participant_verification",
        targetId: user.id,
        metadata: { phoneMasked: v.phoneMasked, level: v.level },
      });
      await writeStore(store);

      return NextResponse.json({
        ok: true,
        verification: { ...v, pendingEmailCodeHash: undefined, pendingPhoneOtpHash: undefined },
      });
    }

    return NextResponse.json(
      { error: "Unsupported verification action." },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification error." },
      { status: 500 }
    );
  }
}
