import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getSessionFromCookies } from "@/lib/auth";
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
  getCaptchaFailureCount,
  verifyCaptchaResponse,
} from "@/lib/security/captcha-and-ratelimit";
import {
  checkEligibilityRequirements,
  evaluateParticipantEntryRisk,
  getOrCreateVerification,
} from "@/lib/security/risk-engine";
import {
  DEFAULT_GIVEAWAY_RULES,
  appendSecurityAuditLog,
  readStore,
  writeStore,
} from "@/lib/store";
import { resolveAuthenticatedUser } from "@/lib/supabase/sync-user";
import type {
  GiveawayCampaign,
  GiveawayEntryRecord,
  GiveawayPlatform,
  GiveawayRuleConfig,
} from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const giveawayId = searchParams.get("giveawayId");
  const includePublicList = searchParams.get("includePublicList") === "1";
  const session = await getSessionFromCookies();
  const store = await readStore();

  const campaigns = store.giveawayCampaigns || [];
  const entries = (store.giveawayEntries || []).filter((e) =>
    giveawayId ? e.giveawayId === giveawayId : true
  );

  const eligibleEntries = entries.filter((e) => e.status === "eligible");

  const userEntries = session?.userId
    ? entries.filter((e) => e.userId === session.userId)
    : [];

  const userCases = session?.userId
    ? (store.fraudReviewCases || []).filter(
        (c) =>
          c.userId === session.userId &&
          (!giveawayId || c.giveawayId === giveawayId)
      )
    : [];

  return NextResponse.json({
    campaigns,
    defaultRules: store.defaultGiveawayRules || DEFAULT_GIVEAWAY_RULES,
    totalEntriesCount: entries.length,
    eligibleEntriesCount: eligibleEntries.length,
    ...(includePublicList
      ? {
          publicEligibleEntries: eligibleEntries.slice(0, 500).map((e) => ({
            id: e.id,
            handleNormalized: e.handleNormalized,
            platform: e.platform,
            commentText: e.commentText,
            createdAt: e.createdAt,
          })),
        }
      : {}),
    userEntries,
    userCases,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = String(body?.action || "enter_giveaway");
    const session = await getSessionFromCookies();
    const netCtx = extractRequestNetworkContext(request);
    const store = await readStore();
    if (session?.userId) {
      await resolveAuthenticatedUser(store, session.userId);
    }
    const nowIso = new Date().toISOString();

    if (action === "launch_campaign") {
      const title = String(body?.title || "").trim();
      const prizeTitle = String(body?.prizeTitle || "").trim();
      const platform = (body?.platform || "youtube") as GiveawayPlatform;
      if (!title || !prizeTitle) {
        return NextResponse.json(
          { error: "Giveaway title and prize description are required." },
          { status: 400 }
        );
      }

      const rules: GiveawayRuleConfig = {
        ...(store.defaultGiveawayRules || DEFAULT_GIVEAWAY_RULES),
        ...(body?.rules || {}),
        autoLaunchProfilePopup: true,
      };

      const hostUser = session?.userId
        ? store.users.find((u) => u.id === session.userId)
        : undefined;

      const campaign: GiveawayCampaign = {
        id: `gw-${randomUUID().slice(0, 8)}`,
        title,
        platform,
        prizeTitle,
        sourceUrl: body?.sourceUrl ? String(body.sourceUrl).trim() : undefined,
        hostUsername: hostUser ? `@${hostUser.username}` : "@LuckyArenaHost",
        status: "active",
        rules,
        createdAt: nowIso,
      };

      if (!store.giveawayCampaigns) store.giveawayCampaigns = [];
      store.giveawayCampaigns.unshift(campaign);

      appendSecurityAuditLog(store, {
        actorUserId: hostUser?.id,
        actorUsername: hostUser?.username || "guest_organizer",
        actorRole: hostUser?.role || "organizer",
        action: "GIVEAWAY_CAMPAIGN_LAUNCHED",
        targetType: "giveaway_campaign",
        targetId: campaign.id,
        metadata: { verificationLevel: rules.verificationLevel, rules },
      });
      await writeStore(store);

      return NextResponse.json({ ok: true, campaign }, { status: 201 });
    }

    if (action === "appeal") {
      if (!session?.userId) {
        return NextResponse.json(
          { error: "Sign in to submit an appeal." },
          { status: 401 }
        );
      }
      const caseId = String(body?.caseId || "");
      const appealMessage = String(body?.appealMessage || "").trim();
      if (!caseId || appealMessage.length < 10) {
        return NextResponse.json(
          { error: "Provide an explanation (at least 10 characters) for your appeal." },
          { status: 400 }
        );
      }

      const targetCase = (store.fraudReviewCases || []).find(
        (c) => c.id === caseId && c.userId === session.userId
      );
      if (!targetCase) {
        return NextResponse.json(
          { error: "Security review case not found." },
          { status: 404 }
        );
      }

      targetCase.status = "appealed";
      targetCase.appealMessage = appealMessage;
      targetCase.appealedAt = nowIso;

      const user = store.users.find((u) => u.id === session.userId);
      appendSecurityAuditLog(store, {
        actorUserId: session.userId,
        actorUsername: user?.username || session.userId,
        actorRole: session.role,
        action: "PARTICIPANT_APPEAL_SUBMITTED",
        targetType: "fraud_review_case",
        targetId: targetCase.id,
        reason: appealMessage,
      });
      await writeStore(store);

      return NextResponse.json({
        ok: true,
        reviewCase: targetCase,
        message: "Appeal submitted for administrator review.",
      });
    }

    // Default action: enter_giveaway
    const giveawayId = String(body?.giveawayId || "gw-yt-001").trim();
    const campaign = (store.giveawayCampaigns || []).find(
      (c) => c.id === giveawayId
    );
    const rules: GiveawayRuleConfig =
      campaign?.rules || store.defaultGiveawayRules || DEFAULT_GIVEAWAY_RULES;

    const subjectKey = session?.userId || netCtx.networkBucket;
    const accountRate = checkRateLimit(
      `entry:${giveawayId}:${subjectKey}`,
      5,
      5 * 60 * 1000
    );
    const networkRate = checkRateLimit(
      `entry-net:${netCtx.networkBucket}`,
      12,
      2 * 60 * 1000
    );

    if (!accountRate.allowed || !networkRate.allowed) {
      return NextResponse.json(
        {
          error:
            "Submission rate limit reached. Automated bursts are temporarily held.",
          retryAfterSeconds: Math.max(
            accountRate.retryAfterSeconds,
            networkRate.retryAfterSeconds
          ),
        },
        { status: 429 }
      );
    }

    // Optional inline CAPTCHA solve during entry
    if (body?.captchaToken || body?.captchaAnswer || body?.turnstileToken) {
      const cap = await verifyCaptchaResponse({
        subjectKey,
        challengeToken: body?.captchaToken,
        answer: body?.captchaAnswer,
        turnstileToken: body?.turnstileToken,
      });
      if (!cap.ok) {
        return NextResponse.json({ error: cap.error }, { status: 400 });
      }
      if (session?.userId) {
        const v = getOrCreateVerification(store, session.userId);
        v.captchaVerifiedAt = nowIso;
        if (v.emailVerified && v.level === "basic") v.level = "standard";
        v.updatedAt = nowIso;
      }
    }

    // Server-side verification & account-age gate (never trust client checks)
    const eligibility = checkEligibilityRequirements(store, {
      userId: session?.userId,
      rules,
    });
    if (!eligibility.eligible) {
      return NextResponse.json(
        {
          error: eligibility.reasons[0],
          eligibility,
          requiresVerification: true,
        },
        { status: 403 }
      );
    }

    const platform = (body?.platform ||
      campaign?.platform ||
      "manual") as GiveawayPlatform;
    const rawHandle = String(
      body?.handle ||
        (session?.userId
          ? store.users.find((u) => u.id === session.userId)?.username
          : "") ||
        ""
    ).trim();
    const handleNormalized = rawHandle.toLowerCase().replace(/^@/, "");

    if (!handleNormalized) {
      return NextResponse.json(
        { error: "Participant handle or comment username is required." },
        { status: 400 }
      );
    }

    const { sessionKey } = await getOrCreateSessionKeyFromCookies();
    const sessResult = session?.userId
      ? recordSessionActivity(store, {
          sessionKey,
          userId: session.userId,
          userAgentFamily: parseUserAgentFamily(
            request.headers.get("user-agent")
          ),
          ipHash: netCtx.ipHash,
          networkBucket: netCtx.networkBucket,
        })
      : null;

    if (sessResult?.revoked) {
      return NextResponse.json(
        { error: "Session revoked. Please sign in again." },
        { status: 401 }
      );
    }

    const netResult = analyzeAndRecordNetworkRisk(store, {
      userId: session?.userId,
      sessionId: sessResult?.session.id,
      networkContext: netCtx,
      eventType: "entry",
    });

    const connectedSocial = session?.userId
      ? store.connectedAccounts.find(
          (a) =>
            a.userId === session.userId &&
            a.platform === platform &&
            a.verificationStatus !== "revoked"
        )
      : undefined;

    const platformAccountId = body?.platformAccountId
      ? String(body.platformAccountId).trim()
      : connectedSocial?.platformAccountId;

    const evaluation = evaluateParticipantEntryRisk(store, {
      giveawayId,
      userId: session?.userId,
      sessionId: sessResult?.session.id,
      platform,
      platformAccountId,
      externalCommentId: body?.externalCommentId
        ? String(body.externalCommentId).trim()
        : undefined,
      handleNormalized,
      rules,
      networkEvents: netResult.events,
      sessionEvents: sessResult?.events || [],
      captchaFailures: getCaptchaFailureCount(subjectKey),
      submissionVelocityCount: accountRate.recentCount,
    });

    if (!evaluation.allowed) {
      await writeStore(store);
      return NextResponse.json(
        {
          error: evaluation.blockingReason || evaluation.userMessage,
          riskLevel: evaluation.riskLevel,
          riskScore: evaluation.riskScore,
        },
        { status: 409 }
      );
    }

    if (!store.giveawayEntries) store.giveawayEntries = [];
    const entry: GiveawayEntryRecord = {
      id: `ent-${randomUUID().slice(0, 8)}`,
      giveawayId,
      userId: session?.userId,
      sessionId: sessResult?.session.id,
      connectedSocialId: connectedSocial?.id,
      platform,
      platformAccountId,
      externalCommentId: body?.externalCommentId
        ? String(body.externalCommentId).trim()
        : undefined,
      handleNormalized,
      commentText: String(body?.commentText || "Verified participant entry").trim(),
      status: evaluation.entryStatus,
      riskLevel: evaluation.riskLevel,
      riskScore: evaluation.riskScore,
      ruleApplied: evaluation.signals[0]?.ruleId,
      createdAt: nowIso,
    };

    store.giveawayEntries.unshift(entry);
    if (evaluation.reviewCase) {
      evaluation.reviewCase.entryId = entry.id;
    }

    appendSecurityAuditLog(store, {
      actorUserId: session?.userId,
      actorUsername: handleNormalized,
      actorRole: session?.role || "user",
      action:
        entry.status === "held"
          ? "GIVEAWAY_ENTRY_HELD"
          : "GIVEAWAY_ENTRY_RECORDED",
      targetType: "giveaway_entry",
      targetId: entry.id,
      metadata: {
        giveawayId,
        riskLevel: evaluation.riskLevel,
        riskScore: evaluation.riskScore,
      },
    });
    await writeStore(store);

    const response = NextResponse.json({
      ok: true,
      entry,
      riskLevel: evaluation.riskLevel,
      riskScore: evaluation.riskScore,
      userMessage:
        evaluation.userMessage || "Entry confirmed and verified.",
      reviewCase: evaluation.reviewCase || null,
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
      { error: err instanceof Error ? err.message : "Entry submission failed." },
      { status: 500 }
    );
  }
}
