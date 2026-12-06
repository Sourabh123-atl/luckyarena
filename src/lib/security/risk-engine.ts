import { randomUUID } from "node:crypto";
import type {
  FraudDetectionEvent,
  FraudReviewCase,
  FraudReviewEvidence,
  FraudRiskScoreRecord,
  GiveawayRuleConfig,
  ParticipantVerification,
  PlatformStore,
  RiskLevel,
} from "../types";

export interface EntryRiskInput {
  giveawayId: string;
  userId?: string;
  sessionId?: string;
  platform: "youtube" | "instagram" | "tiktok" | "facebook" | "manual";
  platformAccountId?: string;
  externalCommentId?: string;
  handleNormalized: string;
  rules: GiveawayRuleConfig;
  networkEvents?: FraudDetectionEvent[];
  sessionEvents?: FraudDetectionEvent[];
  captchaFailures?: number;
  submissionVelocityCount?: number;
  nowMs?: number;
}

export interface EntryRiskEvaluation {
  allowed: boolean;
  entryStatus: "eligible" | "held" | "rejected";
  riskScore: number;
  riskLevel: RiskLevel;
  blockingReason?: string;
  userMessage?: string;
  signals: FraudDetectionEvent[];
  reviewCase?: FraudReviewCase;
}

const VERIFICATION_RANK: Record<
  ParticipantVerification["level"],
  number
> = {
  none: 0,
  basic: 1,
  standard: 2,
  high_security: 3,
};

export function getOrCreateVerification(
  store: PlatformStore,
  userId: string
): ParticipantVerification {
  if (!store.participantVerifications) store.participantVerifications = [];
  let v = store.participantVerifications.find((item) => item.userId === userId);
  if (!v) {
    const u = store.users.find((user) => user.id === userId);
    const created = u?.createdAt || new Date().toISOString();
    v = {
      userId,
      level: u?.isVerified ? "basic" : "none",
      emailVerified: Boolean(u?.isVerified),
      emailVerifiedAt: u?.isVerified ? created : undefined,
      phoneVerified: false,
      createdAt: created,
      updatedAt: created,
    };
    store.participantVerifications.push(v);
  }
  return v;
}

export function checkEligibilityRequirements(
  store: PlatformStore,
  params: {
    userId?: string;
    rules: GiveawayRuleConfig;
    nowMs?: number;
  }
): { eligible: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const nowMs = params.nowMs ?? Date.now();
  const { rules, userId } = params;

  if (rules.verificationLevel === "none") {
    return { eligible: true, reasons };
  }

  if (!userId) {
    reasons.push(
      "Sign in with a verified LuckyArena account before entering this giveaway."
    );
    return { eligible: false, reasons };
  }

  const user = store.users.find((u) => u.id === userId);
  if (!user) {
    reasons.push("Account record not found.");
    return { eligible: false, reasons };
  }
  if (user.isSuspended) {
    reasons.push("Account is currently suspended pending security review.");
    return { eligible: false, reasons };
  }

  const verification = getOrCreateVerification(store, userId);

  if (rules.minAccountAgeHours > 0) {
    const ageHours =
      (nowMs - new Date(user.createdAt).getTime()) / (1000 * 60 * 60);
    if (ageHours < rules.minAccountAgeHours) {
      const remaining = Math.ceil(rules.minAccountAgeHours - ageHours);
      reasons.push(
        `Account waiting period active: requires ${rules.minAccountAgeHours}h account age (~${remaining}h remaining).`
      );
    }
  }

  if (!verification.emailVerified) {
    reasons.push("Verified email required (Basic level).");
  }
  if (
    (rules.verificationLevel === "standard" ||
      rules.verificationLevel === "high_security" ||
      rules.verificationLevel === "high_value") &&
    VERIFICATION_RANK[verification.level] < VERIFICATION_RANK.standard &&
    !verification.captchaVerifiedAt
  ) {
    reasons.push("CAPTCHA verification required (Standard level).");
  }
  if (
    (rules.verificationLevel === "high_security" ||
      rules.verificationLevel === "high_value") &&
    !verification.phoneVerified
  ) {
    reasons.push("Phone OTP verification required (High Security / High Value level).");
  }

  return { eligible: reasons.length === 0, reasons };
}

/**
 * Multi-signal explainable fraud risk scorer.
 * Enforces: weak signals (IP, VPN, shared session) NEVER trigger automatic permanent bans
 * and NEVER elevate a participant to CRITICAL on their own.
 */
export function evaluateParticipantEntryRisk(
  store: PlatformStore,
  input: EntryRiskInput
): EntryRiskEvaluation {
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const signals: FraudDetectionEvent[] = [
    ...(input.networkEvents || []),
    ...(input.sessionEvents || []),
  ];

  const existingEntries = store.giveawayEntries || [];
  const activeEntriesForGiveaway = existingEntries.filter(
    (e) =>
      e.giveawayId === input.giveawayId &&
      (e.status === "eligible" || e.status === "held")
  );

  let confirmedViolation = false;
  let hardBlockReason: string | undefined;

  // 1. Duplicate external comment ID (strict exact duplicate)
  if (input.externalCommentId) {
    const dupComment = activeEntriesForGiveaway.find(
      (e) => e.externalCommentId === input.externalCommentId
    );
    if (dupComment) {
      confirmedViolation = true;
      hardBlockReason = "Duplicate comment ID already recorded in this giveaway.";
      signals.push({
        id: `fev-${randomUUID().slice(0, 8)}`,
        userId: input.userId,
        giveawayId: input.giveawayId,
        ruleId: "DUP_COMMENT_ID",
        signalType: "duplicate_comment",
        severity: "CRITICAL",
        scoreDelta: 85,
        isWeakSignal: false,
        explanation: hardBlockReason,
        evidence: { externalCommentId: input.externalCommentId },
        createdAt: nowIso,
      });
    }
  }

  // 2. Social account connected to multiple LuckyArena accounts
  if (input.platformAccountId && input.userId) {
    const linkedUsersForSocial = (store.connectedAccounts || []).filter(
      (a) =>
        a.platform === input.platform &&
        a.platformAccountId === input.platformAccountId &&
        a.userId !== input.userId &&
        a.verificationStatus !== "revoked"
    );
    if (linkedUsersForSocial.length > 0) {
      signals.push({
        id: `fev-${randomUUID().slice(0, 8)}`,
        userId: input.userId,
        giveawayId: input.giveawayId,
        ruleId: "SOCIAL_MULTI_ACCOUNT_LINK",
        signalType: "social_duplication",
        severity: "HIGH",
        scoreDelta: 65,
        isWeakSignal: false,
        explanation: `This ${input.platform} account ID (${input.platformAccountId}) is linked to another LuckyArena profile.`,
        evidence: {
          platform: input.platform,
          platformAccountId: input.platformAccountId,
          conflictingUsers: linkedUsersForSocial.length,
        },
        createdAt: nowIso,
      });
    }
  }

  // 3. One entry per verified social account rule
  if (input.rules.onePerSocialAccount && !input.rules.allowMultipleEntries) {
    const matchingSocial = activeEntriesForGiveaway.find((e) => {
      if (e.platform !== input.platform) return false;
      if (input.platformAccountId && e.platformAccountId) {
        return e.platformAccountId === input.platformAccountId;
      }
      return e.handleNormalized === input.handleNormalized;
    });
    if (matchingSocial) {
      confirmedViolation = true;
      hardBlockReason = `Only one entry per ${input.platform} account is permitted in this giveaway.`;
      signals.push({
        id: `fev-${randomUUID().slice(0, 8)}`,
        userId: input.userId,
        giveawayId: input.giveawayId,
        ruleId: "DUP_SOCIAL_ENTRY",
        signalType: "duplicate_social_entry",
        severity: "CRITICAL",
        scoreDelta: 85,
        isWeakSignal: false,
        explanation: hardBlockReason,
        evidence: {
          platform: input.platform,
          handleNormalized: input.handleNormalized,
          platformAccountId: input.platformAccountId,
        },
        createdAt: nowIso,
      });
    }
  }

  // 4. One entry per LuckyArena account rule
  if (
    input.rules.onePerUserAccount &&
    !input.rules.allowMultipleEntries &&
    input.userId
  ) {
    const dupUser = activeEntriesForGiveaway.find(
      (e) => e.userId === input.userId
    );
    if (dupUser) {
      confirmedViolation = true;
      hardBlockReason =
        "This LuckyArena account already holds an active entry in this giveaway.";
      signals.push({
        id: `fev-${randomUUID().slice(0, 8)}`,
        userId: input.userId,
        giveawayId: input.giveawayId,
        ruleId: "DUP_LUCKYARENA_ACCOUNT",
        signalType: "duplicate_user_entry",
        severity: "CRITICAL",
        scoreDelta: 80,
        isWeakSignal: false,
        explanation: hardBlockReason,
        evidence: { userId: input.userId },
        createdAt: nowIso,
      });
    }
  }

  // 5. CAPTCHA failures / bot submission velocity
  if ((input.captchaFailures || 0) >= 2) {
    signals.push({
      id: `fev-${randomUUID().slice(0, 8)}`,
      userId: input.userId,
      giveawayId: input.giveawayId,
      ruleId: "BOT_CAPTCHA_FAILURES",
      signalType: "captcha_failures",
      severity: "MEDIUM",
      scoreDelta: 25,
      isWeakSignal: true,
      explanation: `Multiple CAPTCHA failures (${input.captchaFailures}) recorded before entry.`,
      evidence: { failures: input.captchaFailures },
      createdAt: nowIso,
    });
  }

  if ((input.submissionVelocityCount || 0) >= 4) {
    signals.push({
      id: `fev-${randomUUID().slice(0, 8)}`,
      userId: input.userId,
      giveawayId: input.giveawayId,
      ruleId: "BOT_SUBMISSION_VELOCITY",
      signalType: "bot_velocity",
      severity: "HIGH",
      scoreDelta: 45,
      isWeakSignal: false,
      explanation: `Rapid submission burst (${input.submissionVelocityCount} attempts) triggered temporary anti-bot hold.`,
      evidence: { attempts: input.submissionVelocityCount },
      createdAt: nowIso,
    });
  }

  // 6. Prior confirmed violations / unverified status
  if (input.userId) {
    const priorConfirmed = (store.fraudReviewCases || []).filter(
      (c) =>
        c.userId === input.userId &&
        (c.status === "rejected" || c.status === "appeal_denied")
    );
    if (priorConfirmed.length > 0) {
      signals.push({
        id: `fev-${randomUUID().slice(0, 8)}`,
        userId: input.userId,
        giveawayId: input.giveawayId,
        ruleId: "HIST_PRIOR_VIOLATION",
        signalType: "historical_fraud",
        severity: "HIGH",
        scoreDelta: 35,
        isWeakSignal: false,
        explanation: `Account has ${priorConfirmed.length} prior confirmed giveaway violation(s) on file (persists across IP/VPN changes).`,
        evidence: { priorCases: priorConfirmed.map((c) => c.id) },
        createdAt: nowIso,
      });
    }
  }

  // Compute total score with Weak-Signal Safety Guard
  let rawScore = signals.reduce((acc, s) => acc + s.scoreDelta, 0);
  rawScore = Math.min(100, Math.max(0, rawScore));

  const hasStrongSignal = signals.some((s) => !s.isWeakSignal);
  const weakCount = signals.filter((s) => s.isWeakSignal).length;

  // Never permanently punish or escalate to CRITICAL based solely on weak signals (IP, VPN, shared session)
  if (!hasStrongSignal) {
    rawScore = Math.min(rawScore, weakCount <= 1 ? 45 : 65);
  }

  let riskLevel: RiskLevel = "LOW";
  if (confirmedViolation || (hasStrongSignal && rawScore >= 80)) {
    riskLevel = "CRITICAL";
  } else if (rawScore >= 55) {
    riskLevel = "HIGH";
  } else if (rawScore >= 30) {
    riskLevel = "MEDIUM";
  }

  let entryStatus: EntryRiskEvaluation["entryStatus"] = "eligible";
  let allowed = true;
  let userMessage: string | undefined;

  if (confirmedViolation) {
    entryStatus = "rejected";
    allowed = false;
    userMessage =
      hardBlockReason ||
      "Duplicate entry blocked under published giveaway fairness rules.";
  } else if (riskLevel === "CRITICAL") {
    entryStatus = "held";
    allowed = true;
    userMessage =
      "Your giveaway entry requires additional verification and admin review. This helps us maintain fair participation for everyone.";
  } else if (riskLevel === "HIGH" || input.rules.highValueManualReview) {
    entryStatus = "held";
    allowed = true;
    userMessage =
      "Your giveaway entry requires additional verification. This helps us maintain fair participation for everyone.";
  } else if (riskLevel === "MEDIUM") {
    entryStatus = "eligible";
    allowed = true;
    userMessage =
      "Your entry was accepted with an additional verification recommendation.";
  }

  // Persist telemetry & review cases
  if (!store.fraudDetectionEvents) store.fraudDetectionEvents = [];
  if (!store.fraudRiskScores) store.fraudRiskScores = [];
  if (!store.fraudReviewCases) store.fraudReviewCases = [];
  if (!store.fraudReviewEvidence) store.fraudReviewEvidence = [];

  for (const ev of signals) {
    store.fraudDetectionEvents.unshift(ev);
  }
  if (store.fraudDetectionEvents.length > 800) {
    store.fraudDetectionEvents = store.fraudDetectionEvents.slice(0, 800);
  }

  const scoreRecord: FraudRiskScoreRecord = {
    id: `rsk-${randomUUID().slice(0, 8)}`,
    userId: input.userId,
    giveawayId: input.giveawayId,
    totalScore: rawScore,
    riskLevel,
    signals: signals.map((s) => ({
      ruleId: s.ruleId,
      signalType: s.signalType,
      scoreDelta: s.scoreDelta,
      isWeakSignal: s.isWeakSignal,
      explanation: s.explanation,
    })),
    evaluatedAt: nowIso,
  };
  store.fraudRiskScores.unshift(scoreRecord);
  if (store.fraudRiskScores.length > 500) {
    store.fraudRiskScores = store.fraudRiskScores.slice(0, 500);
  }

  let reviewCase: FraudReviewCase | undefined;
  if (riskLevel !== "LOW" || input.rules.highValueManualReview) {
    const caseId = `case-${randomUUID().slice(0, 8)}`;
    reviewCase = {
      id: caseId,
      giveawayId: input.giveawayId,
      userId: input.userId,
      handle: input.handleNormalized,
      status: confirmedViolation
        ? "rejected"
        : riskLevel === "MEDIUM"
        ? "additional_verification_requested"
        : "open",
      riskLevel,
      riskScore: rawScore,
      summary:
        signals.map((s) => s.explanation).slice(0, 2).join(" ") ||
        "High-value giveaway manual security review.",
      createdAt: nowIso,
    };
    store.fraudReviewCases.unshift(reviewCase);

    for (const s of signals) {
      const evRow: FraudReviewEvidence = {
        id: `evi-${randomUUID().slice(0, 8)}`,
        caseId,
        eventId: s.id,
        signalType: s.signalType,
        label: s.ruleId,
        detail: s.explanation,
        createdAt: nowIso,
      };
      store.fraudReviewEvidence.unshift(evRow);
    }
  }

  return {
    allowed,
    entryStatus,
    riskScore: rawScore,
    riskLevel,
    blockingReason: hardBlockReason,
    userMessage,
    signals,
    reviewCase,
  };
}
