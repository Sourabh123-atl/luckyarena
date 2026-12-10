import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import {
  createCaptchaChallenge,
  verifyCaptchaResponse,
} from "@/lib/security/captcha-and-ratelimit";
import { extractRequestNetworkContext } from "@/lib/security/network-risk";
import { getOrCreateVerification } from "@/lib/security/risk-engine";
import { resolveAuthenticatedUser } from "@/lib/supabase/sync-user";
import { appendSecurityAuditLog, readStore, writeStore } from "@/lib/store";

export async function GET() {
  const challenge = createCaptchaChallenge();
  return NextResponse.json({ challenge });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const session = await getSessionFromCookies();
    const netCtx = extractRequestNetworkContext(request);
    const subjectKey = session?.userId || netCtx.networkBucket;

    const result = await verifyCaptchaResponse({
      subjectKey,
      challengeToken: body?.challengeToken,
      answer: body?.answer,
      turnstileToken: body?.turnstileToken,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: result.error,
          failureCount: result.failureCountForSubject,
        },
        { status: 400 }
      );
    }

    if (session?.userId) {
      const store = await readStore();
      const user = await resolveAuthenticatedUser(store, session.userId);
      const v = getOrCreateVerification(store, session.userId);
      const nowIso = new Date().toISOString();
      v.captchaVerifiedAt = nowIso;
      if (v.emailVerified && v.level === "basic") {
        v.level = "standard";
      } else if (v.level === "none") {
        // Remains 'none' until email verification completes too
        v.updatedAt = nowIso;
      }
      v.updatedAt = nowIso;

      appendSecurityAuditLog(store, {
        actorUserId: session.userId,
        actorUsername: user?.username || session.userId,
        actorRole: session.role,
        action: "CAPTCHA_VERIFIED",
        targetType: "participant_verification",
        targetId: session.userId,
        metadata: { provider: result.provider, newLevel: v.level },
      });
      await writeStore(store);

      return NextResponse.json({
        ok: true,
        provider: result.provider,
        verification: v,
      });
    }

    return NextResponse.json({
      ok: true,
      provider: result.provider,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "CAPTCHA check failed." },
      { status: 400 }
    );
  }
}
