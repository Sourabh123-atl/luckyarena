import { createHash, randomUUID } from "node:crypto";
import { countMentionsInText, executeSecureDraw } from "../rng";
import { appendAuditLog, appendSecurityAuditLog } from "../store";
import { checkEligibilityRequirements, getOrCreateVerification } from "./risk-engine";
import type {
  GiveawayComment,
  GiveawayDrawLog,
  GiveawayEligibilitySnapshot,
  GiveawayExclusionRecord,
  GiveawayPlatform,
  GiveawayRuleConfig,
  PlatformStore,
  WinnerVerificationRecord,
} from "../types";

export interface ProtectedDrawParams {
  giveawayId?: string;
  giveawayTitle: string;
  prizeTitle: string;
  platform: GiveawayPlatform;
  sourceUrl?: string;
  hostChannelId?: string;
  thumbnailUrl?: string;
  hostAvatarUrl?: string;
  hostUsername: string;
  participants: GiveawayComment[];
  winnerCount: number;
  substitutesCount?: number;
  deduplicateUsers: boolean;
  requiredKeyword?: string;
  requiredMention?: string;
  minMentions?: number;
  minComments?: number;
  blockList?: string[];
  bonusUsers?: string[];
  prizesByRank?: string[];
  excludePreviousWinners: boolean;
  requireSubscriberOnly: boolean;
  strictPublicSubscribersOnly?: boolean;
  dataSource: "official_api" | "csv_import" | "manual_entry" | "sample_dataset";
  rules?: Partial<GiveawayRuleConfig>;
}

export interface ProtectedDrawOutput {
  draw: GiveawayDrawLog;
  snapshot: GiveawayEligibilitySnapshot;
  exclusions: GiveawayExclusionRecord[];
  winnerVerifications: WinnerVerificationRecord[];
  heldSkippedCount: number;
  duplicateSocialBlocked: number;
}

/**
 * 9-Step Winner Protection System:
 * 1. Recalculate eligibility on server
 * 2. Check duplicate social accounts & comment IDs
 * 3. Exclude confirmed duplicates / unverified accounts with recorded reasons
 * 4. Check security hold entries
 * 5. Freeze eligible snapshot + SHA-256 hash
 * 6. Cryptographically select winner(s) via node:crypto.randomInt
 * 7. Persist draw timestamp, snapshot, exclusion logs, and audit trail
 * 8. Re-verify selected winner(s) before final prize confirmation
 */
export async function runProtectedDraw(
  store: PlatformStore,
  params: ProtectedDrawParams
): Promise<ProtectedDrawOutput> {
  const giveawayId = params.giveawayId || `gw-${randomUUID().slice(0, 8)}`;
  const drawId = `draw-${randomUUID().slice(0, 10)}`;
  const snapshotId = `snap-${randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();

  const rules: GiveawayRuleConfig = {
    ...(store.defaultGiveawayRules || {
      verificationLevel: "standard",
      minAccountAgeHours: 0,
      onePerSocialAccount: true,
      onePerUserAccount: true,
      onePerVerifiedParticipant: true,
      allowMultipleEntries: false,
      highValueManualReview: false,
      autoLaunchProfilePopup: true,
    }),
    ...params.rules,
  };

  if (!store.giveawayEligibilitySnapshots) store.giveawayEligibilitySnapshots = [];
  if (!store.giveawayExclusions) store.giveawayExclusions = [];
  if (!store.winnerVerifications) store.winnerVerifications = [];

  const previousWinnerNames = params.excludePreviousWinners
    ? store.giveawayDraws.flatMap((d) => d.winners.map((w) => w.username))
    : [];
  const excludedWinnerSet = new Set(
    previousWinnerNames.map((n) => n.trim().toLowerCase().replace(/^@/, ""))
  );

  // Merge any persisted held/rejected giveaway entries for this giveawayId
  const persistedEntries = (store.giveawayEntries || []).filter(
    (e) => e.giveawayId === giveawayId
  );
  const heldEntryUsers = new Set(
    persistedEntries
      .filter((e) => e.status === "held")
      .map((e) => e.handleNormalized)
  );
  const rejectedEntryUsers = new Set(
    persistedEntries
      .filter((e) => e.status === "rejected" || e.status === "excluded")
      .map((e) => e.handleNormalized)
  );

  // Also enforce suspended users + duplicate OAuth social accounts across LuckyArena users
  const suspendedHandles = new Set(
    store.users
      .filter((u) => u.isSuspended)
      .map((u) => u.username.toLowerCase())
  );

  const seenCommentIds = new Set<string>();
  const seenPlatformIds = new Set<string>();
  const seenUserIds = new Set<string>();

  const exclusions: GiveawayExclusionRecord[] = [];
  const preFilteredPool: GiveawayComment[] = [];
  let heldSkippedCount = 0;
  let duplicateSocialBlocked = 0;

  // When minComments > 1, count comments per social/handle across active rules before deduping
  const safeMinComments = Math.max(1, Math.floor(params.minComments || 1));
  const blockedNorms = new Set(
    (params.blockList || []).map((u) => u.trim().toLowerCase().replace(/^@/, ""))
  );
  const kwLower = params.requiredKeyword?.trim().toLowerCase() || "";
  const mentionLower = params.requiredMention
    ? params.requiredMention.trim().toLowerCase().replace(/^@/, "")
    : "";
  const minMentionsReq = params.minMentions || 0;
  const preCounts = new Map<string, number>();
  if (safeMinComments > 1) {
    const preSeenCommentIds = new Set<string>();
    for (const c of params.participants) {
      if (c.externalCommentId) {
        if (preSeenCommentIds.has(c.externalCommentId)) continue;
        preSeenCommentIds.add(c.externalCommentId);
      }
      const h = c.username.trim().toLowerCase().replace(/^@/, "");
      if (!h || blockedNorms.has(h) || excludedWinnerSet.has(h)) continue;
      if (kwLower && !c.commentText.toLowerCase().includes(kwLower)) continue;
      if (mentionLower && !c.commentText.toLowerCase().includes(`@${mentionLower}`)) {
        continue;
      }
      if (minMentionsReq > 0 && countMentionsInText(c.commentText) < minMentionsReq) {
        continue;
      }
      if (params.requireSubscriberOnly) {
        if (c.isSubscriber === false) continue;
        if (params.strictPublicSubscribersOnly && c.isSubscriber !== true) continue;
      }
      const key = c.platformAccountId || c.authorChannelId || h;
      preCounts.set(key, (preCounts.get(key) || 0) + 1);
    }
  }

  for (const comment of params.participants) {
    const normHandle = comment.username.trim().toLowerCase().replace(/^@/, "");
    if (!normHandle) continue;

    if (comment.externalCommentId) {
      if (seenCommentIds.has(comment.externalCommentId)) {
        duplicateSocialBlocked += 1;
        exclusions.push({
          id: `excl-${randomUUID().slice(0, 8)}`,
          giveawayId,
          snapshotId,
          userId: comment.userId,
          handle: comment.username,
          reasonCode: "DUPLICATE_COMMENT_ID",
          reasonDetail: `Duplicate comment ID ${comment.externalCommentId} removed prior to draw.`,
          createdAt: nowIso,
        });
        continue;
      }
      seenCommentIds.add(comment.externalCommentId);
    }

    if (suspendedHandles.has(normHandle) || rejectedEntryUsers.has(normHandle)) {
      exclusions.push({
        id: `excl-${randomUUID().slice(0, 8)}`,
        giveawayId,
        snapshotId,
        userId: comment.userId,
        handle: comment.username,
        reasonCode: "CONFIRMED_RULE_VIOLATION",
        reasonDetail: "Participant excluded due to confirmed suspension or violation.",
        createdAt: nowIso,
      });
      continue;
    }

    if (heldEntryUsers.has(normHandle)) {
      heldSkippedCount += 1;
      exclusions.push({
        id: `excl-${randomUUID().slice(0, 8)}`,
        giveawayId,
        snapshotId,
        userId: comment.userId,
        handle: comment.username,
        reasonCode: "SECURITY_HOLD_PENDING",
        reasonDetail: "Entry temporarily on security hold awaiting admin/verification resolution.",
        createdAt: nowIso,
      });
      continue;
    }

    if (params.requireSubscriberOnly) {
      if (comment.isSubscriber === false) {
        exclusions.push({
          id: `excl-${randomUUID().slice(0, 8)}`,
          giveawayId,
          snapshotId,
          userId: comment.userId,
          handle: comment.username,
          reasonCode: "NOT_SUBSCRIBED_TO_HOST",
          reasonDetail: "Excluded because user is confirmed not subscribed to the host channel.",
          createdAt: nowIso,
        });
        continue;
      }
      if (params.strictPublicSubscribersOnly && comment.isSubscriber !== true) {
        exclusions.push({
          id: `excl-${randomUUID().slice(0, 8)}`,
          giveawayId,
          snapshotId,
          userId: comment.userId,
          handle: comment.username,
          reasonCode: "SUBSCRIPTION_PRIVATE_UNVERIFIED",
          reasonDetail:
            "Excluded under Strict Public Subscribers mode (user subscriptions are private/unverified).",
          createdAt: nowIso,
        });
        continue;
      }
    }

    if (excludedWinnerSet.has(normHandle)) {
      exclusions.push({
        id: `excl-${randomUUID().slice(0, 8)}`,
        giveawayId,
        snapshotId,
        userId: comment.userId,
        handle: comment.username,
        reasonCode: "PREVIOUS_WINNER_EXCLUDED",
        reasonDetail: "Excluded under 'Exclude past winners' giveaway rule.",
        createdAt: nowIso,
      });
      continue;
    }

    if (safeMinComments > 1) {
      const socialOrHandle =
        comment.platformAccountId || comment.authorChannelId || normHandle;
      if ((preCounts.get(socialOrHandle) || 0) < safeMinComments) {
        exclusions.push({
          id: `excl-${randomUUID().slice(0, 8)}`,
          giveawayId,
          snapshotId,
          userId: comment.userId,
          handle: comment.username,
          reasonCode: "MIN_COMMENTS_NOT_MET",
          reasonDetail: `Requires at least ${safeMinComments} qualifying comments.`,
          createdAt: nowIso,
        });
        continue;
      }
    }

    // Deduplicate by official platformAccountId / YouTube authorChannelId when available
    const socialId = comment.platformAccountId || comment.authorChannelId;
    if (socialId && rules.onePerSocialAccount && !rules.allowMultipleEntries) {
      if (seenPlatformIds.has(socialId)) {
        duplicateSocialBlocked += 1;
        exclusions.push({
          id: `excl-${randomUUID().slice(0, 8)}`,
          giveawayId,
          snapshotId,
          userId: comment.userId,
          handle: comment.username,
          reasonCode: "DUPLICATE_SOCIAL_ACCOUNT_ID",
          reasonDetail: `Platform account ${socialId} already represented by an earlier entry.`,
          createdAt: nowIso,
        });
        continue;
      }
      seenPlatformIds.add(socialId);
    }

    // Check LuckyArena user eligibility & one-entry-per-user when participant has linked userId
    if (comment.userId) {
      if (rules.onePerUserAccount && !rules.allowMultipleEntries) {
        if (seenUserIds.has(comment.userId)) {
          duplicateSocialBlocked += 1;
          exclusions.push({
            id: `excl-${randomUUID().slice(0, 8)}`,
            giveawayId,
            snapshotId,
            userId: comment.userId,
            handle: comment.username,
            reasonCode: "DUPLICATE_LUCKYARENA_USER",
            reasonDetail: "LuckyArena account already entered.",
            createdAt: nowIso,
          });
          continue;
        }
        seenUserIds.add(comment.userId);
      }

      if (params.dataSource === "manual_entry" && params.rules?.verificationLevel && params.rules.verificationLevel !== "none") {
        const check = checkEligibilityRequirements(store, {
          userId: comment.userId,
          rules,
        });
        if (!check.eligible) {
          exclusions.push({
            id: `excl-${randomUUID().slice(0, 8)}`,
            giveawayId,
            snapshotId,
            userId: comment.userId,
            handle: comment.username,
            reasonCode: "VERIFICATION_INCOMPLETE",
            reasonDetail: check.reasons.join(" "),
            createdAt: nowIso,
          });
          continue;
        }
      }
    }

    preFilteredPool.push(comment);
  }

  const result = executeSecureDraw({
    participants: preFilteredPool,
    winnerCount: params.winnerCount,
    substitutesCount: params.substitutesCount || 0,
    deduplicateUsers: params.deduplicateUsers && !rules.allowMultipleEntries,
    requiredKeyword: params.requiredKeyword,
    requiredMention: params.requiredMention,
    minMentions: params.minMentions || 0,
    minComments: 1,
    blockList: params.blockList || [],
    bonusUsers: params.bonusUsers || [],
    prizesByRank: params.prizesByRank || [],
    excludeUsernames: [],
    requireSubscriberOnly: params.requireSubscriberOnly,
    strictPublicSubscribersOnly: Boolean(params.strictPublicSubscribersOnly),
  });

  if (result.eligibleParticipants.length === 0 || result.winners.length === 0) {
    throw new Error(
      "No eligible participants matched your rules and security filters."
    );
  }

  // Record duplicate-by-handle removals as exclusion records too
  const totalRemovedInRng =
    preFilteredPool.length - result.eligibleParticipants.length;

  const frozenHash = createHash("sha256")
    .update(`${result.snapshotSha256}|${giveawayId}|${result.drawnAt}`)
    .digest("hex");

  const snapshot: GiveawayEligibilitySnapshot = {
    id: snapshotId,
    giveawayId,
    drawId,
    totalEntries: params.participants.length,
    eligibleCount: result.eligibleParticipants.length,
    heldCount: heldSkippedCount,
    excludedCount: exclusions.length + totalRemovedInRng,
    duplicateSocialBlocked: duplicateSocialBlocked + result.duplicatesRemoved,
    snapshotSha256: frozenHash,
    ruleConfig: rules,
    createdAt: result.drawnAt,
  };

  store.giveawayEligibilitySnapshots.unshift(snapshot);
  store.giveawayExclusions.unshift(...exclusions);
  if (store.giveawayExclusions.length > 1000) {
    store.giveawayExclusions = store.giveawayExclusions.slice(0, 1000);
  }

  const drawRecord: GiveawayDrawLog = {
    id: drawId,
    giveawayId,
    giveawayTitle: params.giveawayTitle,
    platform: params.platform,
    sourceUrl: params.sourceUrl,
    hostChannelId: params.hostChannelId,
    thumbnailUrl: params.thumbnailUrl,
    hostAvatarUrl: params.hostAvatarUrl,
    prizeTitle: params.prizeTitle,
    hostUsername: params.hostUsername,
    totalImported: params.participants.length,
    eligibleCount: result.eligibleParticipants.length,
    duplicatesRemoved: result.duplicatesRemoved + duplicateSocialBlocked,
    keywordFilter: params.requiredKeyword || undefined,
    excludedPreviousWinners: params.excludePreviousWinners,
    snapshotSha256: result.snapshotSha256,
    rngAlgorithm: result.rngAlgorithm,
    winners: result.winners,
    substitutes: result.substitutes.length > 0 ? result.substitutes : undefined,
    drawnAt: result.drawnAt,
    dataSource: params.dataSource,
  };

  // Step 9: Post-selection re-verification of selected winners
  const winnerVerifications: WinnerVerificationRecord[] = result.winners.map(
    (w) => {
      const matchedEntry = preFilteredPool.find(
        (c) =>
          c.username.trim().toLowerCase() === w.username.trim().toLowerCase()
      );
      const userId = matchedEntry?.userId;
      const user = userId ? store.users.find((u) => u.id === userId) : undefined;
      const verification = userId
        ? getOrCreateVerification(store, userId)
        : undefined;

      const linkedSocial = (store.connectedAccounts || []).find(
        (a) =>
          a.platform === params.platform &&
          ((userId && a.userId === userId) ||
            a.handle.toLowerCase() === w.username.trim().toLowerCase())
      );

      const hasOpenCase = (store.fraudReviewCases || []).some(
        (c) =>
          (userId && c.userId === userId) &&
          (c.status === "open" ||
            c.status === "additional_verification_requested" ||
            c.status === "appealed")
      );

      const postCheckPassed = Boolean(!user?.isSuspended && !hasOpenCase);
      const socialOwnershipStatus: WinnerVerificationRecord["socialOwnershipStatus"] =
        linkedSocial?.verificationStatus === "verified_oauth"
          ? "verified_oauth"
          : linkedSocial
          ? "self_reported"
          : "unavailable";

      const needsManualConfirmation =
        !postCheckPassed ||
        rules.highValueManualReview ||
        Boolean(user && user.isSuspended);

      return {
        id: `wv-${randomUUID().slice(0, 8)}`,
        drawId,
        winnerId: w.id,
        userId,
        handle: w.username,
        preCheckPassed: true,
        postCheckPassed,
        socialOwnershipStatus,
        verificationLevel: verification?.level || "none",
        status: needsManualConfirmation ? "pending_review" : "verified",
        notes: needsManualConfirmation
          ? "Winner held for post-selection ownership & eligibility confirmation before prize dispatch."
          : socialOwnershipStatus === "verified_oauth"
          ? "Passed pre-draw snapshot, OAuth ownership recheck, and eligibility audit."
          : "Passed pre-draw snapshot & anti-duplicate checks (OAuth channel ownership verification unavailable for public comment import).",
        verifiedAt: needsManualConfirmation ? undefined : nowIso,
        createdAt: nowIso,
      };
    }
  );

  store.winnerVerifications.unshift(...winnerVerifications);
  store.giveawayDraws.unshift(drawRecord);

  await appendAuditLog(store, {
    actor: params.hostUsername,
    action: "GIVEAWAY_DRAW_EXECUTED",
    entityType: "giveaway",
    entityId: drawId,
    summary: `Selected ${result.winners.length} winner(s) from ${result.eligibleParticipants.length} eligible entries (blocked ${duplicateSocialBlocked + result.duplicatesRemoved} duplicates, skipped ${heldSkippedCount} held).`,
  });

  appendSecurityAuditLog(store, {
    actorUsername: params.hostUsername,
    actorRole: "organizer",
    action: "PROTECTED_WINNER_DRAW",
    targetType: "giveaway_draw",
    targetId: drawId,
    reason: `Snapshot ${snapshot.id} frozen (${snapshot.snapshotSha256.slice(0, 12)}...).`,
    metadata: {
      eligibleCount: snapshot.eligibleCount,
      excludedCount: snapshot.excludedCount,
      heldSkippedCount,
    },
  });

  return {
    draw: drawRecord,
    snapshot,
    exclusions,
    winnerVerifications,
    heldSkippedCount,
    duplicateSocialBlocked,
  };
}
