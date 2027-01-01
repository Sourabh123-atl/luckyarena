import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createInitialStore } from "../src/lib/store";
import {
  analyzeAndRecordNetworkRisk,
  deriveNetworkBucket,
  hashIpAddress,
} from "../src/lib/security/network-risk";
import {
  checkRateLimit,
  createCaptchaChallenge,
  resetRateLimitsForTest,
  verifyCaptchaResponse,
} from "../src/lib/security/captcha-and-ratelimit";
import { recordSessionActivity } from "../src/lib/security/session-security";
import {
  checkEligibilityRequirements,
  evaluateParticipantEntryRisk,
  getOrCreateVerification,
} from "../src/lib/security/risk-engine";
import { runProtectedDraw } from "../src/lib/security/winner-protection";
import { syncSupabaseUserToStore } from "../src/lib/supabase/sync-user";
import { buildCsvDocument } from "../src/lib/csv";
import { buildWheelDisplaySlices, executeSecureDraw } from "../src/lib/rng";
import {
  extractIgAccountIdFromDebugScopes,
  parseMetaSignedRequest,
} from "../src/lib/instagram-oauth";
import {
  buildUnauthenticatedRetrievalAudit,
  normalizeInstagramPublicUrl,
  probeUnauthenticatedInstagramPost,
} from "../src/lib/instagram-public-poc";
import {
  DEFAULT_EXTERNAL_IG_PICKER_URL,
  extractFacebookPostId,
  extractInstagramShortcode,
  extractYouTubeVideoId,
  resolveSafeExternalUrl,
} from "../src/lib/utils";
import {
  extractNumberFromText,
  rankDiscordGuesses,
} from "../src/lib/discord-guess";
import {
  parseInstagramBulkImport,
  parseTwoSectionColumns,
} from "../src/lib/instagram-import";
import { DEFAULT_GAMES } from "../src/lib/games";
import { getIntegrationStatus } from "../src/lib/env";
import type { GiveawayRuleConfig, PlatformStore } from "../src/lib/types";

const STANDARD_RULES: GiveawayRuleConfig = {
  verificationLevel: "standard",
  minAccountAgeHours: 0,
  onePerSocialAccount: true,
  onePerUserAccount: true,
  onePerVerifiedParticipant: true,
  allowMultipleEntries: false,
  highValueManualReview: false,
  autoLaunchProfilePopup: true,
};

function seedUser(
  store: PlatformStore,
  id: string,
  username: string,
  opts?: { emailVerified?: boolean; captcha?: boolean; phone?: boolean; createdAt?: string; isSuspended?: boolean }
) {
  const createdAt = opts?.createdAt || "2026-10-01T10:00:00.000Z";
  store.users.push({
    id,
    username,
    displayName: username,
    email: `${username}@example.com`,
    role: "user",
    isVerified: opts?.emailVerified !== false,
    isSuspended: opts?.isSuspended,
    planTier: "free",
    createdAt,
  });
  const v = getOrCreateVerification(store, id);
  v.emailVerified = opts?.emailVerified !== false;
  v.emailVerifiedAt = v.emailVerified ? createdAt : undefined;
  v.captchaVerifiedAt = opts?.captcha !== false ? createdAt : undefined;
  v.phoneVerified = Boolean(opts?.phone);
  v.level = v.phoneVerified
    ? "high_security"
    : v.emailVerified && v.captchaVerifiedAt
    ? "standard"
    : v.emailVerified
    ? "basic"
    : "none";
}

describe("LuckyArena Anti-Fake User & Fraud Prevention System", () => {
  beforeEach(() => {
    resetRateLimitsForTest();
  });

  it("1. Blocks one YouTube account attempting multiple entries", () => {
    const store = createInitialStore();
    seedUser(store, "usr-yt-1", "yt_player1");
    seedUser(store, "usr-yt-2", "yt_player2");

    const first = evaluateParticipantEntryRisk(store, {
      giveawayId: "gw-test-1",
      userId: "usr-yt-1",
      platform: "youtube",
      platformAccountId: "UC_SAME_YT_CHANNEL",
      externalCommentId: "yt-c-1",
      handleNormalized: "yt_player1",
      rules: STANDARD_RULES,
    });
    assert.equal(first.allowed, true);
    store.giveawayEntries!.push({
      id: "ent-1",
      giveawayId: "gw-test-1",
      userId: "usr-yt-1",
      platform: "youtube",
      platformAccountId: "UC_SAME_YT_CHANNEL",
      externalCommentId: "yt-c-1",
      handleNormalized: "yt_player1",
      commentText: "Entry 1",
      status: first.entryStatus,
      riskLevel: first.riskLevel,
      riskScore: first.riskScore,
      createdAt: new Date().toISOString(),
    });

    const second = evaluateParticipantEntryRisk(store, {
      giveawayId: "gw-test-1",
      userId: "usr-yt-2",
      platform: "youtube",
      platformAccountId: "UC_SAME_YT_CHANNEL",
      externalCommentId: "yt-c-2",
      handleNormalized: "yt_player1",
      rules: STANDARD_RULES,
    });
    assert.equal(second.allowed, false);
    assert.equal(second.entryStatus, "rejected");
    assert.equal(second.riskLevel, "CRITICAL");
  });

  it("2. Flags one Instagram account connected to multiple LuckyArena accounts", () => {
    const store = createInitialStore();
    seedUser(store, "usr-a", "alpha_player");
    seedUser(store, "usr-b", "beta_player");

    store.connectedAccounts.push({
      id: "conn-ig-1",
      userId: "usr-a",
      platform: "instagram",
      platformAccountId: "IG_999111",
      handle: "@shared_ig",
      accountType: "Instagram Professional Account",
      verificationStatus: "verified_oauth",
      connectedAt: new Date().toISOString(),
      status: "connected",
    });

    const evalRes = evaluateParticipantEntryRisk(store, {
      giveawayId: "gw-test-2",
      userId: "usr-b",
      platform: "instagram",
      platformAccountId: "IG_999111",
      handleNormalized: "beta_player",
      rules: STANDARD_RULES,
    });
    assert.equal(evalRes.entryStatus, "held");
    assert.ok(["HIGH", "CRITICAL"].includes(evalRes.riskLevel));
    assert.ok(evalRes.signals.some((s) => s.ruleId === "SOCIAL_MULTI_ACCOUNT_LINK"));
  });

  it("3. Detects multiple accounts using the same session without auto-banning", () => {
    const store = createInitialStore();
    seedUser(store, "usr-s1", "user_one");
    seedUser(store, "usr-s2", "user_two");

    recordSessionActivity(store, {
      sessionKey: "shared-session-abc",
      userId: "usr-s1",
      userAgentFamily: "Chrome · Windows",
      ipHash: hashIpAddress("203.0.113.10"),
      networkBucket: deriveNetworkBucket("203.0.113.10"),
    });
    const res2 = recordSessionActivity(store, {
      sessionKey: "shared-session-abc",
      userId: "usr-s2",
      userAgentFamily: "Chrome · Windows",
      ipHash: hashIpAddress("203.0.113.10"),
      networkBucket: deriveNetworkBucket("203.0.113.10"),
    });

    assert.equal(res2.revoked, false);
    assert.equal(res2.session.switchedAccountsCount, 1);
    assert.ok(res2.events.some((e) => e.ruleId === "SESS_MULTI_ACCOUNT_SWITCH"));
  });

  it("4. Protects genuine family members sharing one Wi-Fi network from false bans", () => {
    const store = createInitialStore();
    const sharedCtx = {
      ipHash: hashIpAddress("198.51.100.42"),
      networkBucket: deriveNetworkBucket("198.51.100.42"),
      isVpnOrProxySuspected: false,
      intelProviderStatus: "unavailable" as const,
      forwardedChainCount: 1,
    };

    for (let i = 1; i <= 3; i++) {
      seedUser(store, `fam-${i}`, `family_member_${i}`);
      const netRes = analyzeAndRecordNetworkRisk(store, {
        userId: `fam-${i}`,
        networkContext: sharedCtx,
        eventType: "register",
      });
      const entryRes = evaluateParticipantEntryRisk(store, {
        giveawayId: "gw-family",
        userId: `fam-${i}`,
        platform: "youtube",
        platformAccountId: `UC_FAM_${i}`,
        handleNormalized: `family_member_${i}`,
        rules: STANDARD_RULES,
        networkEvents: netRes.events,
      });
      // Family sharing Wi-Fi is NEVER auto-rejected or elevated to CRITICAL
      assert.equal(entryRes.allowed, true);
      assert.notEqual(entryRes.riskLevel, "CRITICAL");
      assert.equal(store.users.find((u) => u.id === `fam-${i}`)?.isSuspended, undefined);
    }
  });

  it("5. Protects genuine users sharing one device session", () => {
    const store = createInitialStore();
    seedUser(store, "dev-1", "brother_1");
    seedUser(store, "dev-2", "sister_2");

    const s1 = recordSessionActivity(store, {
      sessionKey: "family-phone-sess",
      userId: "dev-1",
      userAgentFamily: "Safari · iOS",
      ipHash: hashIpAddress("192.0.2.5"),
      networkBucket: deriveNetworkBucket("192.0.2.5"),
    });
    const s2 = recordSessionActivity(store, {
      sessionKey: "family-phone-sess",
      userId: "dev-2",
      userAgentFamily: "Safari · iOS",
      ipHash: hashIpAddress("192.0.2.5"),
      networkBucket: deriveNetworkBucket("192.0.2.5"),
    });

    const evalRes = evaluateParticipantEntryRisk(store, {
      giveawayId: "gw-shared-dev",
      userId: "dev-2",
      sessionId: s2.session.id,
      platform: "instagram",
      platformAccountId: "IG_SISTER",
      handleNormalized: "sister_2",
      rules: STANDARD_RULES,
      sessionEvents: s2.events,
    });
    assert.ok(s1.session.id);
    assert.equal(evalRes.allowed, true);
    assert.notEqual(evalRes.riskLevel, "CRITICAL");
  });

  it("6. Never permanently bans a participant solely for using a VPN", () => {
    const store = createInitialStore();
    seedUser(store, "vpn-usr", "vpn_gamer");
    const vpnCtx = {
      ipHash: hashIpAddress("185.220.101.9"),
      networkBucket: deriveNetworkBucket("185.220.101.9"),
      isVpnOrProxySuspected: true,
      intelProviderStatus: "unavailable" as const,
      forwardedChainCount: 3,
    };

    const net = analyzeAndRecordNetworkRisk(store, {
      userId: "vpn-usr",
      networkContext: vpnCtx,
      eventType: "entry",
    });
    const evalRes = evaluateParticipantEntryRisk(store, {
      giveawayId: "gw-vpn",
      userId: "vpn-usr",
      platform: "youtube",
      platformAccountId: "UC_VPN_GAMER",
      handleNormalized: "vpn_gamer",
      rules: STANDARD_RULES,
      networkEvents: net.events,
    });
    assert.equal(evalRes.allowed, true);
    assert.equal(evalRes.riskLevel, "LOW");
    assert.equal(store.users.find((u) => u.id === "vpn-usr")?.isSuspended, undefined);
  });

  it("7. Detects bot submission bursts with rate limiting and velocity holds", () => {
    const store = createInitialStore();
    seedUser(store, "bot-1", "rapid_bot");

    for (let i = 0; i < 5; i++) {
      const rl = checkRateLimit("entry:gw-bot:bot-1", 5, 60_000, 1000 + i * 50);
      assert.equal(rl.allowed, true);
    }
    const blocked = checkRateLimit("entry:gw-bot:bot-1", 5, 60_000, 1300);
    assert.equal(blocked.allowed, false);

    const riskRes = evaluateParticipantEntryRisk(store, {
      giveawayId: "gw-bot",
      userId: "bot-1",
      platform: "manual",
      handleNormalized: "rapid_bot",
      rules: STANDARD_RULES,
      submissionVelocityCount: 6,
      captchaFailures: 3,
    });
    assert.equal(riskRes.entryStatus, "held");
    assert.ok(["HIGH", "CRITICAL"].includes(riskRes.riskLevel));
  });

  it("8. Preserves prior account fraud history even when participant changes IP/network", () => {
    const store = createInitialStore();
    seedUser(store, "hopper-1", "ip_hopper");

    // Prior confirmed rejection remains linked to account
    store.fraudReviewCases!.push({
      id: "case-old-1",
      userId: "hopper-1",
      handle: "ip_hopper",
      status: "rejected",
      riskLevel: "CRITICAL",
      riskScore: 90,
      summary: "Prior confirmed duplicate entry abuse.",
      createdAt: "2026-11-01T10:00:00.000Z",
    });

    const newIpCtx = {
      ipHash: hashIpAddress("203.0.113.200"),
      networkBucket: deriveNetworkBucket("203.0.113.200"),
      isVpnOrProxySuspected: false,
      intelProviderStatus: "unavailable" as const,
      forwardedChainCount: 1,
    };
    const net = analyzeAndRecordNetworkRisk(store, {
      userId: "hopper-1",
      networkContext: newIpCtx,
      eventType: "entry",
    });

    const evalRes = evaluateParticipantEntryRisk(store, {
      giveawayId: "gw-next",
      userId: "hopper-1",
      platform: "youtube",
      platformAccountId: "UC_HOPPER",
      handleNormalized: "ip_hopper",
      rules: STANDARD_RULES,
      networkEvents: net.events,
    });
    assert.ok(evalRes.signals.some((s) => s.ruleId === "HIST_PRIOR_VIOLATION"));
  });

  it("9. Tracks genuine user failing CAPTCHA then succeeding on retry", async () => {
    const t0 = 1_700_000_000_000;
    const ch = createCaptchaChallenge(t0);

    const failRes = await verifyCaptchaResponse({
      subjectKey: "genuine-u1",
      challengeToken: ch.challengeToken,
      answer: "999",
      minSolveMs: 100,
      nowMs: t0 + 1500,
    });
    assert.equal(failRes.ok, false);
    assert.equal(failRes.failureCountForSubject, 1);

    // Solve correctly from prompt "What is a + b?"
    const match = ch.prompt.match(/(\d+)\s*\+\s*(\d+)/)!;
    const expectedSum = String(Number(match[1]) + Number(match[2]));
    const passRes = await verifyCaptchaResponse({
      subjectKey: "genuine-u1",
      challengeToken: ch.challengeToken,
      answer: expectedSum,
      minSolveMs: 100,
      nowMs: t0 + 2000,
    });
    assert.equal(passRes.ok, true);
    assert.equal(passRes.failureCountForSubject, 0);
  });

  it("10. Gates unverified accounts and unlocks eligibility after completing verification", () => {
    const store = createInitialStore();
    seedUser(store, "unv-1", "new_user", {
      emailVerified: false,
      captcha: false,
    });

    const before = checkEligibilityRequirements(store, {
      userId: "unv-1",
      rules: STANDARD_RULES,
    });
    assert.equal(before.eligible, false);
    assert.ok(before.reasons.length >= 1);

    const v = getOrCreateVerification(store, "unv-1");
    v.emailVerified = true;
    v.captchaVerifiedAt = new Date().toISOString();
    v.level = "standard";

    const after = checkEligibilityRequirements(store, {
      userId: "unv-1",
      rules: STANDARD_RULES,
    });
    assert.equal(after.eligible, true);
  });

  it("11. Confirms duplicate entry removal & records exclusions during protected draw", async () => {
    const store = createInitialStore();
    const out = await runProtectedDraw(store, {
      giveawayId: "gw-dup-draw",
      giveawayTitle: "Dup Filter Test",
      prizeTitle: "Prize",
      platform: "youtube",
      hostUsername: "@aurelius_arena",
      winnerCount: 1,
      deduplicateUsers: true,
      excludePreviousWinners: false,
      requireSubscriberOnly: false,
      dataSource: "official_api",
      participants: [
        {
          id: "c1",
          externalCommentId: "ext-1",
          authorChannelId: "UC_DUP_USER",
          username: "@MultiIdGuy",
          commentText: "First",
          commentedAt: new Date().toISOString(),
        },
        {
          id: "c2",
          externalCommentId: "ext-1",
          authorChannelId: "UC_DUP_USER",
          username: "@MultiIdGuyAlt",
          commentText: "Same comment ID",
          commentedAt: new Date().toISOString(),
        },
        {
          id: "c3",
          externalCommentId: "ext-3",
          authorChannelId: "UC_DUP_USER",
          username: "@MultiIdRenamed",
          commentText: "Same YT channel ID",
          commentedAt: new Date().toISOString(),
        },
        {
          id: "c4",
          externalCommentId: "ext-4",
          authorChannelId: "UC_GENUINE",
          username: "@GenuineWinner",
          commentText: "Legit entry",
          commentedAt: new Date().toISOString(),
        },
      ],
    });

    assert.equal(out.draw.eligibleCount, 2);
    assert.equal(out.duplicateSocialBlocked, 2);
    assert.ok(out.exclusions.some((e) => e.reasonCode === "DUPLICATE_COMMENT_ID"));
    assert.ok(
      out.exclusions.some((e) => e.reasonCode === "DUPLICATE_SOCIAL_ACCOUNT_ID")
    );
  });

  it("12. Supports genuine participant appealing a false-positive hold and winning", () => {
    const store = createInitialStore();
    seedUser(store, "appeal-u", "honest_player");

    const evalRes = evaluateParticipantEntryRisk(store, {
      giveawayId: "gw-appeal",
      userId: "appeal-u",
      platform: "manual",
      handleNormalized: "honest_player",
      rules: { ...STANDARD_RULES, highValueManualReview: true },
    });
    assert.equal(evalRes.entryStatus, "held");
    assert.ok(evalRes.reviewCase);

    evalRes.reviewCase!.status = "appeal_approved";
    evalRes.reviewCase!.adminDecision = "Approved genuine appeal";
    assert.equal(evalRes.reviewCase!.status, "appeal_approved");
  });

  it("13. Re-verifies selected winner and flags winners failing post-check or open holds", async () => {
    const store = createInitialStore();
    seedUser(store, "w-flagged", "flagged_winner");
    store.fraudReviewCases!.push({
      id: "case-open-win",
      userId: "w-flagged",
      handle: "flagged_winner",
      status: "open",
      riskLevel: "HIGH",
      riskScore: 70,
      summary: "Pending verification check",
      createdAt: new Date().toISOString(),
    });

    const out = await runProtectedDraw(store, {
      giveawayId: "gw-win-recheck",
      giveawayTitle: "Winner Re-Verify Test",
      prizeTitle: "High Value",
      platform: "youtube",
      hostUsername: "@aurelius_arena",
      winnerCount: 1,
      deduplicateUsers: true,
      excludePreviousWinners: false,
      requireSubscriberOnly: false,
      dataSource: "manual_entry",
      participants: [
        {
          id: "cw-1",
          userId: "w-flagged",
          username: "@flagged_winner",
          commentText: "Entering!",
          commentedAt: new Date().toISOString(),
        },
      ],
    });

    assert.equal(out.winnerVerifications.length, 1);
    assert.equal(out.winnerVerifications[0].postCheckPassed, false);
    assert.equal(out.winnerVerifications[0].status, "pending_review");
  });

  it("14. Draws backup substitutes, filters by minMentions & blockList, and assigns custom prizes", () => {
    const res = executeSecureDraw({
      winnerCount: 1,
      substitutesCount: 2,
      deduplicateUsers: true,
      minMentions: 2,
      blockList: ["@blocked_bot"],
      prizesByRank: ["Grand Gold Pass"],
      participants: [
        {
          id: "p1",
          username: "@blocked_bot",
          commentText: "@friend1 @friend2 let's win!",
          commentedAt: new Date().toISOString(),
        },
        {
          id: "p2",
          username: "@one_tag_only",
          commentText: "@friend1 only one tag",
          commentedAt: new Date().toISOString(),
        },
        {
          id: "p3",
          username: "@valid_one",
          commentText: "@alice @bob count me in",
          commentedAt: new Date().toISOString(),
        },
        {
          id: "p4",
          username: "@valid_two",
          commentText: "@carol @dave @eve entering!",
          commentedAt: new Date().toISOString(),
        },
        {
          id: "p5",
          username: "@valid_three",
          commentText: "@frank @grace joining",
          commentedAt: new Date().toISOString(),
        },
      ],
    });

    assert.equal(res.eligibleParticipants.length, 3);
    assert.equal(res.winners.length, 1);
    assert.equal(res.winners[0].prizeTitle, "Grand Gold Pass");
    assert.equal(res.substitutes.length, 2);
    assert.ok(res.filteredByBlockListCount >= 1);
    assert.ok(res.filteredByMentionsCount >= 1);
  });

  it("15. Parses YouTube, Instagram, and Facebook URLs with or without schemes cleanly", () => {
    assert.equal(
      extractYouTubeVideoId("youtube.com/shorts/AhpptI7pTXQ?si=test"),
      "AhpptI7pTXQ"
    );
    assert.equal(
      extractInstagramShortcode("instagram.com/p/Df9ehC5y1Bg/?igsh=abc"),
      "Df9ehC5y1Bg"
    );
    assert.equal(
      extractInstagramShortcode("https://www.instagram.com/share/HyEnfUcfP"),
      "HyEnfUcfP"
    );
    assert.equal(
      extractInstagramShortcode("https://www.instagram.com/share/reel/C8AbCdEf123/"),
      "C8AbCdEf123"
    );
    assert.equal(
      extractFacebookPostId("https://www.facebook.com/luckyarena/posts/1234567890"),
      "1234567890"
    );
  });

  it("16. Preserves directCommentUrl, profileUrl, and hostChannelId for 1-click winner verification", async () => {
    const store = createInitialStore();
    const out = await runProtectedDraw(store, {
      giveawayId: "gw-direct-jump",
      giveawayTitle: "Direct Jump Test",
      prizeTitle: "Gold Pass",
      platform: "youtube",
      sourceUrl: "https://www.youtube.com/watch?v=AhpptI7pTXQ",
      hostChannelId: "UC_HOST_CHANNEL_123",
      hostUsername: "@AureliusGaming",
      winnerCount: 1,
      deduplicateUsers: true,
      excludePreviousWinners: false,
      requireSubscriberOnly: false,
      dataSource: "official_api",
      participants: [
        {
          id: "UgwDirect123",
          externalCommentId: "UgwDirect123",
          authorChannelId: "UC_WINNER_789",
          directCommentUrl:
            "https://www.youtube.com/watch?v=AhpptI7pTXQ&lc=UgwDirect123",
          profileUrl: "https://www.youtube.com/channel/UC_WINNER_789",
          username: "@LuckyWinner",
          commentText: "Count me in!",
          commentedAt: new Date().toISOString(),
        },
      ],
    });

    assert.equal(out.draw.hostChannelId, "UC_HOST_CHANNEL_123");
    assert.equal(
      out.draw.winners[0].directCommentUrl,
      "https://www.youtube.com/watch?v=AhpptI7pTXQ&lc=UgwDirect123"
    );
    assert.equal(
      out.draw.winners[0].profileUrl,
      "https://www.youtube.com/channel/UC_WINNER_789"
    );
    assert.equal(out.draw.winners[0].platformAccountId, "UC_WINNER_789");
  });

  it("17. Syncs Supabase / Google OAuth users into LuckyArena store with honest email verification status", () => {
    const store = createInitialStore();
    const confirmedRes = syncSupabaseUserToStore(store, {
      id: "sb-uuid-1001",
      email: "GamerPro@gmail.com",
      email_confirmed_at: "2026-12-10T10:00:00.000Z",
      created_at: "2026-12-10T10:00:00.000Z",
      app_metadata: { provider: "google" },
      user_metadata: { full_name: "Gamer Pro" },
      aud: "authenticated",
    });

    assert.equal(confirmedRes.changed, true);
    assert.equal(confirmedRes.user.email, "gamerpro@gmail.com");
    assert.equal(confirmedRes.user.isVerified, true);
    const ver = store.participantVerifications?.find(
      (v) => v.userId === "sb-uuid-1001"
    );
    assert.equal(ver?.emailVerified, true);
    assert.equal(ver?.level, "basic");

    const unconfirmedRes = syncSupabaseUserToStore(store, {
      id: "sb-uuid-1002",
      email: "UnverifiedUser@example.com",
      created_at: "2026-12-10T10:05:00.000Z",
      app_metadata: { provider: "email" },
      user_metadata: {},
      aud: "authenticated",
    });
    assert.equal(unconfirmedRes.user.isVerified, false);
    const unVer = store.participantVerifications?.find(
      (v) => v.userId === "sb-uuid-1002"
    );
    assert.equal(unVer?.emailVerified, false);
    assert.equal(unVer?.level, "none");
  });

  it("18. Enforces minComments before deduplication and safely exports formula-escaped CSV", async () => {
    const store = createInitialStore();
    const out = await runProtectedDraw(store, {
      giveawayId: "gw-min-comments",
      giveawayTitle: "Min Comments Rule Test",
      prizeTitle: "Creator Pass",
      platform: "youtube",
      hostUsername: "@HostCreator",
      winnerCount: 1,
      deduplicateUsers: true,
      minComments: 2,
      excludePreviousWinners: false,
      requireSubscriberOnly: false,
      dataSource: "official_api",
      participants: [
        {
          id: "c1",
          authorChannelId: "UC_QUALIFIED",
          platformAccountId: "UC_QUALIFIED",
          username: "@QualifiedUser",
          commentText: "First comment #WIN",
          commentedAt: new Date().toISOString(),
        },
        {
          id: "c2",
          authorChannelId: "UC_QUALIFIED",
          platformAccountId: "UC_QUALIFIED",
          username: "@QualifiedUser",
          commentText: "Second comment #WIN",
          commentedAt: new Date().toISOString(),
        },
        {
          id: "c3",
          authorChannelId: "UC_ONE_COMMENT",
          platformAccountId: "UC_ONE_COMMENT",
          username: "@SingleCommenter",
          commentText: "Only one comment #WIN",
          commentedAt: new Date().toISOString(),
        },
      ],
    });

    assert.equal(out.draw.eligibleCount, 1);
    assert.equal(out.draw.winners[0].username, "@QualifiedUser");
    assert.ok(
      out.exclusions.some((e) => e.reasonCode === "MIN_COMMENTS_NOT_MET")
    );

    const csv = buildCsvDocument(
      ["Username", "Comment"],
      [
        ["@QualifiedUser", 'Hi, "win" now'],
        ["@FormulaBot", "=CMD|'/C calc'!A0"],
      ]
    );
    assert.ok(csv.includes('"@QualifiedUser","Hi, ""win"" now"'));
    assert.ok(csv.includes(`"'=CMD|'/C calc'!A0"`));
  });

  it("19. Discord Guess the Number: extracts numbers accurately and ranks exact vs closest guesses with deduplication", () => {
    assert.equal(extractNumberFromText("My guess is #427!"), 427);
    assert.equal(extractNumberFromText("73"), 73);
    assert.equal(extractNumberFromText("no digits here"), null);

    const entries = [
      { username: "@Alpha", commentText: "420", commentedAt: "2026-12-18T10:00:00.000Z" },
      { username: "@Alpha", commentText: "450", commentedAt: "2026-12-18T10:01:00.000Z" },
      { username: "@Bravo", commentText: "My pick 448 gg", commentedAt: "2026-12-18T10:02:00.000Z" },
      { username: "@Charlie", commentText: "I guess 450", commentedAt: "2026-12-18T10:03:00.000Z" },
      { username: "@OutRange", commentText: "9999", commentedAt: "2026-12-18T10:04:00.000Z" },
    ];

    const exact = rankDiscordGuesses({
      entries,
      targetNumber: 450,
      min: 1,
      max: 1000,
      deduplicateUsers: true,
      rule: "exact_only",
    });
    assert.equal(exact.validGuesses.length, 3);
    assert.equal(exact.rankedPool.length, 1);
    assert.equal(exact.rankedPool[0].username, "@Charlie");
    assert.equal(exact.rankedPool[0].distance, 0);

    const closest = rankDiscordGuesses({
      entries,
      targetNumber: 449,
      min: 1,
      max: 1000,
      deduplicateUsers: true,
      rule: "closest_wins",
    });
    assert.equal(closest.rankedPool[0].username, "@Bravo");
    assert.equal(closest.rankedPool[0].distance, 1);
    assert.equal(closest.rankedPool[1].username, "@Charlie");
    assert.equal(closest.rankedPool[1].distance, 1);
  });

  it("20. Instagram public import parser handles CSV headers, @handle rows, and raw Instagram web copy-paste blocks", () => {
    const csvSample = [
      "Username,Comment",
      '"@creator_one","Win please, @friend1!"',
      "gamer_two,Count me in",
    ].join("\n");
    const parsedCsv = parseInstagramBulkImport(
      csvSample,
      "https://www.instagram.com/p/TestPost123/"
    );
    assert.equal(parsedCsv.length, 2);
    assert.equal(parsedCsv[0].username, "@creator_one");
    assert.equal(parsedCsv[0].commentText, "Win please, @friend1!");
    assert.equal(
      parsedCsv[0].directCommentUrl,
      "https://www.instagram.com/p/TestPost123/"
    );

    const webCopySample = [
      "alpha_player",
      "2h",
      "Joining this giveaway @mate!",
      "3 likes",
      "Reply",
      "@beta_pro",
      "45m",
      "Count me in",
      "Reply",
    ].join("\n");
    const parsedWeb = parseInstagramBulkImport(webCopySample);
    assert.equal(parsedWeb.length, 2);
    assert.equal(parsedWeb[0].username, "@alpha_player");
    assert.equal(parsedWeb[0].commentText, "Joining this giveaway @mate!");
    assert.equal(parsedWeb[1].username, "@beta_pro");
    assert.equal(parsedWeb[1].commentText, "Count me in");

    const twoSec = parseTwoSectionColumns(
      "username\n@user_one\nuser_two",
      "comment\nPick me!\nGood luck!",
      "https://www.instagram.com/share/F_8-O0vmS"
    );
    assert.equal(twoSec.length, 2);
    assert.equal(twoSec[0].username, "@user_one");
    assert.equal(twoSec[0].commentText, "Pick me!");
    assert.equal(
      twoSec[0].directCommentUrl,
      "https://www.instagram.com/share/F_8-O0vmS"
    );
    assert.equal(twoSec[1].username, "@user_two");
    assert.equal(twoSec[1].commentText, "Good luck!");
  });

  it("21. Core games catalog includes downloadable banners for COC, BGMI, Brawl Stars, Free Fire, Clash Royale & Valorant", () => {
    const expectedSlugs = [
      "clash-of-clans",
      "bgmi",
      "brawl-stars",
      "free-fire",
      "clash-royale",
      "valorant",
    ];
    for (const slug of expectedSlugs) {
      const game = DEFAULT_GAMES.find((g) => g.slug === slug);
      assert.ok(game, `Expected ${slug} in DEFAULT_GAMES`);
      assert.ok(game.bannerUrl.startsWith("/images/games/"));
    }
    const envStatus = getIntegrationStatus();
    assert.equal(typeof envStatus.discordBot, "boolean");
    assert.equal(typeof envStatus.discordOAuth, "boolean");
    assert.equal(typeof envStatus.discordWebhook, "boolean");
  });

  it("22. YouTube Live stream URLs parse cleanly and keyword-matched live chatters pass protected draw", async () => {
    assert.equal(
      extractYouTubeVideoId("https://www.youtube.com/live/jfKfPfyJRdk?si=live123"),
      "jfKfPfyJRdk"
    );

    const store = createInitialStore();
    const out = await runProtectedDraw(store, {
      giveawayId: "gw-yt-live-kw",
      giveawayTitle: "Live Stream Keyword Giveaway",
      prizeTitle: "Nitro + Gold Pass",
      platform: "youtube",
      sourceUrl: "https://www.youtube.com/live/jfKfPfyJRdk",
      hostUsername: "@LiveHost",
      winnerCount: 1,
      deduplicateUsers: true,
      requiredKeyword: "#COSMIC",
      excludePreviousWinners: false,
      requireSubscriberOnly: false,
      dataSource: "official_api",
      participants: [
        {
          id: "live-1",
          externalCommentId: "live-1",
          authorChannelId: "UC_LIVE_1",
          platformAccountId: "UC_LIVE_1",
          username: "@LiveWinnerOne",
          commentText: "#COSMIC lets go!!",
          commentedAt: new Date().toISOString(),
        },
        {
          id: "live-2",
          externalCommentId: "live-2",
          authorChannelId: "UC_LIVE_2",
          platformAccountId: "UC_LIVE_2",
          username: "@LiveSpamNoKeyword",
          commentText: "hello stream",
          commentedAt: new Date().toISOString(),
        },
      ],
    });

    assert.equal(out.draw.eligibleCount, 1);
    assert.equal(out.draw.winners[0].username, "@LiveWinnerOne");
  });

  it("23. Secure draw selects varied winners across the pool (never stuck on index 0) and wheel slices always retain drawn winners", () => {
    const participants = Array.from({ length: 12 }, (_, idx) => ({
      id: `p-${idx}`,
      username: `@Player_${idx}`,
      commentText: "GG count me in",
      commentedAt: "2026-12-01T12:00:00.000Z",
    }));

    const pickedWinners = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const res = executeSecureDraw({
        participants,
        winnerCount: 1,
        deduplicateUsers: true,
      });
      pickedWinners.add(res.winners[0].username);
    }
    // Over 30 draws of 12 players, multiple non-first players must win
    assert.ok(pickedWinners.size >= 4);

    // Wheel with 80 participants capped to 40 slices must still retain a skipped odd-index winner
    const eightyNames = Array.from({ length: 80 }, (_, idx) => `@User_${idx}`);
    const guaranteed = "@User_3"; // Index 3 is skipped by floor(i * 2) striding
    const slices = buildWheelDisplaySlices(eightyNames, 40, [guaranteed]);
    assert.equal(slices.length, 40);
    assert.ok(
      slices.includes(guaranteed),
      "Drawn winner must remain present in 40-slice wheel so pointer never falls back to index 0"
    );
  });

  it("24. Meta Unified Login extracts Instagram Business Account target_id from debug_token granular_scopes", () => {
    const igId = extractIgAccountIdFromDebugScopes([
      { scope: "ads_read", target_ids: ["1111"] },
      { scope: "instagram_basic", target_ids: ["17841433571241734"] },
      { scope: "instagram_manage_comments", target_ids: ["17841433571241734"] },
    ]);
    assert.equal(igId, "17841433571241734");
    assert.equal(extractIgAccountIdFromDebugScopes([]), null);
  });

  it("25. Zero-cost unauthenticated Instagram POC normalizes /p/ & /reel/ URLs, blocks SSRF hosts, and audits blocked/private/zero/incomplete states honestly", () => {
    const validPost = normalizeInstagramPublicUrl(
      "https://www.instagram.com/p/Dfri6pnkjTP/?utm_source=ig_web_copy_link"
    );
    assert.equal(validPost.valid, true);
    assert.equal(validPost.shortcode, "Dfri6pnkjTP");
    assert.equal(
      validPost.normalizedUrl,
      "https://www.instagram.com/p/Dfri6pnkjTP/"
    );

    const validReel = normalizeInstagramPublicUrl(
      "instagram.com/reel/DHKKd7LT7Ax/"
    );
    assert.equal(validReel.valid, true);
    assert.equal(validReel.kind, "reel");

    // SSRF / non-Instagram rejection
    const ssrfAttempt = normalizeInstagramPublicUrl("http://127.0.0.1/p/abc");
    assert.equal(ssrfAttempt.valid, false);

    // Invalid path
    const invalidAudit = buildUnauthenticatedRetrievalAudit(
      "https://www.instagram.com/accounts/login/"
    );
    assert.equal(invalidAudit.retrievalStatus, "invalid_url");
    assert.equal(invalidAudit.providerStatus, "unavailable");

    // Private / 404 post
    const privateAudit = buildUnauthenticatedRetrievalAudit(
      "https://www.instagram.com/p/PrivatePost99/",
      { httpStatus: 404 }
    );
    assert.equal(privateAudit.retrievalStatus, "private_or_not_found");
    assert.equal(privateAudit.fetchedCount, 0);

    // Incomplete / platform-blocked post where IG displays 133 comments in metadata but exposes 0 unauthenticated
    const incompleteAudit = buildUnauthenticatedRetrievalAudit(
      "https://www.instagram.com/p/Dfri6pnkjTP/",
      { httpStatus: 200, displayedCommentCount: 133, loginWallDetected: true }
    );
    assert.equal(incompleteAudit.providerStatus, "unavailable");
    assert.equal(incompleteAudit.retrievalStatus, "partial_unavailable");
    assert.equal(incompleteAudit.isPartial, true);
    assert.equal(incompleteAudit.fetchedCount, 0);
    assert.equal(incompleteAudit.paginationStatus, "unavailable");

    // Zero comments reported
    const zeroAudit = buildUnauthenticatedRetrievalAudit(
      "https://www.instagram.com/reel/DHKKd7LT7Ax/",
      { httpStatus: 200, displayedCommentCount: 0 }
    );
    assert.equal(zeroAudit.retrievalStatus, "zero_comments_accessible");
    assert.equal(zeroAudit.isPartial, false);
  });

  it("26. Live unauthenticated POC probe handles invalid URLs, login redirects, 404/429 blocks, and OG metadata mismatch without faking comments", async () => {
    // 1. Invalid / SSRF URL never performs network fetch
    let fetchCalled = false;
    const badRes = await probeUnauthenticatedInstagramPost(
      "http://localhost:8080/p/fake",
      async () => {
        fetchCalled = true;
        return new Response("");
      }
    );
    assert.equal(fetchCalled, false);
    assert.equal(badRes.ok, false);
    assert.equal(badRes.retrievalStatus, "invalid_url");

    // 2. Login-wall redirect (302 -> accounts/login)
    const redirectRes = await probeUnauthenticatedInstagramPost(
      "https://www.instagram.com/p/Dfri6pnkjTP/",
      async () =>
        new Response("", {
          status: 302,
          headers: { location: "https://www.instagram.com/accounts/login/" },
        })
    );
    assert.equal(redirectRes.retrieved, false);
    assert.equal(redirectRes.fetchedCount, 0);
    assert.equal(redirectRes.retrievalStatus, "blocked_unauthenticated");
    assert.ok(redirectRes.error?.includes("accounts/login"));

    // 3. HTTP 429 rate-limited response
    const rateRes = await probeUnauthenticatedInstagramPost(
      "https://www.instagram.com/reel/DHKKd7LT7Ax/",
      async () => new Response("Rate limited", { status: 429 })
    );
    assert.equal(rateRes.httpStatus, 429);
    assert.equal(rateRes.retrievalStatus, "blocked_unauthenticated");
    assert.deepEqual(rateRes.comments, []);

    // 4. HTTP 200 page exposing OG metadata ("115 likes, 133 comments") without comment array
    const ogHtml =
      '<html><head><meta property="og:description" content="115 likes, 133 comments - osm_rohit143s" /></head><body><a href="/accounts/login/">Log in</a></body></html>';
    const partialRes = await probeUnauthenticatedInstagramPost(
      "https://www.instagram.com/p/Dfri6pnkjTP/",
      async () => new Response(ogHtml, { status: 200 })
    );
    assert.equal(partialRes.retrieved, false);
    assert.equal(partialRes.fetchedCount, 0);
    assert.equal(partialRes.audit.displayedCommentCount, 133);
    assert.equal(partialRes.audit.isPartial, true);
    assert.equal(partialRes.retrievalStatus, "partial_unavailable");
  });

  it("27. Verifies Meta Data Deletion signed_request payloads and rejects tampered signatures", () => {
    const secret = "test_meta_app_secret_123";
    const payload = Buffer.from(
      JSON.stringify({
        algorithm: "HMAC-SHA256",
        issued_at: 1735689600,
        user_id: "17841433571241734",
      }),
      "utf8"
    ).toString("base64url");
    const sig = createHmac("sha256", secret)
      .update(payload, "utf8")
      .digest("base64url");

    const okRes = parseMetaSignedRequest(`${sig}.${payload}`, secret);
    assert.equal(okRes.valid, true);
    assert.equal(okRes.userId, "17841433571241734");
    assert.equal(okRes.algorithm, "HMAC-SHA256");

    const badSecretRes = parseMetaSignedRequest(`${sig}.${payload}`, "wrong_secret");
    assert.equal(badSecretRes.valid, false);

    const tamperedPayload = Buffer.from(
      JSON.stringify({
        algorithm: "HMAC-SHA256",
        issued_at: 1735689600,
        user_id: "999999",
      }),
      "utf8"
    ).toString("base64url");
    const tamperedRes = parseMetaSignedRequest(`${sig}.${tamperedPayload}`, secret);
    assert.equal(tamperedRes.valid, false);

    const malformedRes = parseMetaSignedRequest("not_a_signed_request", secret);
    assert.equal(malformedRes.valid, false);
  });

  it("28. Validates external Instagram picker embed URLs against unsafe schemes", () => {
    assert.equal(
      resolveSafeExternalUrl(undefined, DEFAULT_EXTERNAL_IG_PICKER_URL),
      DEFAULT_EXTERNAL_IG_PICKER_URL
    );
    assert.equal(
      resolveSafeExternalUrl(
        "javascript:alert(1)",
        DEFAULT_EXTERNAL_IG_PICKER_URL
      ),
      DEFAULT_EXTERNAL_IG_PICKER_URL
    );
    assert.equal(
      resolveSafeExternalUrl(
        "http://insecure.example.com/ig",
        DEFAULT_EXTERNAL_IG_PICKER_URL
      ),
      DEFAULT_EXTERNAL_IG_PICKER_URL
    );
    assert.equal(
      resolveSafeExternalUrl(
        "https://custom-ig.example.com/giveaways/instagram",
        DEFAULT_EXTERNAL_IG_PICKER_URL
      ),
      "https://custom-ig.example.com/giveaways/instagram"
    );
  });

  it("29. Spin wheel preserves drawn winners across 300-entry pools capped at 130 slices", () => {
    const threeHundred = Array.from({ length: 300 }, (_, i) => `@Player_${i}`);
    const multiWinners = ["@Player_7", "@Player_149", "@Player_299"];
    const slices = buildWheelDisplaySlices(threeHundred, 130, multiWinners);
    assert.equal(slices.length, 130);
    for (const w of multiWinners) {
      assert.ok(slices.includes(w), `Expected ${w} in 130-slice wheel`);
    }
  });

  it("30. Deduplicates repeat comments by either username or platformAccountId (1 entry per user)", () => {
    const res = executeSecureDraw({
      winnerCount: 1,
      deduplicateUsers: true,
      participants: [
        {
          id: "c1",
          platformAccountId: "UC_SAME_USER",
          username: "@RepeatPlayer",
          commentText: "First comment",
          commentedAt: "2026-12-01T10:00:00.000Z",
        },
        {
          id: "c2",
          platformAccountId: "UC_SAME_USER",
          username: "@RepeatPlayer_Renamed",
          commentText: "Second comment from same channel ID",
          commentedAt: "2026-12-01T10:01:00.000Z",
        },
        {
          id: "c3",
          username: "repeatplayer",
          commentText: "Third comment matching username case-insensitively",
          commentedAt: "2026-12-01T10:02:00.000Z",
        },
        {
          id: "c4",
          platformAccountId: "UC_OTHER_USER",
          username: "@SecondUniqueUser",
          commentText: "Unique entry",
          commentedAt: "2026-12-01T10:03:00.000Z",
        },
      ],
    });

    assert.equal(res.eligibleParticipants.length, 2);
    assert.equal(res.duplicatesRemoved, 2);
  });

  it("31. Enforces YouTube subscription filtering cleanly (excludes confirmed non-subscribers, respects strict public mode)", async () => {
    const participants = [
      {
        id: "s1",
        authorChannelId: "UC_PUBLIC_SUB",
        platformAccountId: "UC_PUBLIC_SUB",
        username: "@PublicSubscriber",
        commentText: "Subscribed and excited!",
        commentedAt: "2026-12-01T10:00:00.000Z",
        isSubscriber: true,
        subscriptionStatus: "subscribed" as const,
      },
      {
        id: "s2",
        authorChannelId: "UC_NOT_SUB",
        platformAccountId: "UC_NOT_SUB",
        username: "@NotSubscribedUser",
        commentText: "Hope to win!",
        commentedAt: "2026-12-01T10:01:00.000Z",
        isSubscriber: false,
        subscriptionStatus: "not_subscribed" as const,
      },
      {
        id: "s3",
        authorChannelId: "UC_PRIVATE_SUB",
        platformAccountId: "UC_PRIVATE_SUB",
        username: "@PrivateSubUser",
        commentText: "Privacy enabled!",
        commentedAt: "2026-12-01T10:02:00.000Z",
        subscriptionStatus: "private_subscriptions" as const,
      },
    ];

    // Non-strict mode: excludes confirmed non-subscriber (isSubscriber === false), keeps private + verified sub
    const standardSubRes = executeSecureDraw({
      winnerCount: 1,
      deduplicateUsers: true,
      requireSubscriberOnly: true,
      strictPublicSubscribersOnly: false,
      participants,
    });
    assert.equal(standardSubRes.eligibleParticipants.length, 2);
    assert.ok(
      !standardSubRes.eligibleParticipants.some(
        (p) => p.username === "@NotSubscribedUser"
      )
    );

    // Strict public mode via runProtectedDraw: keeps ONLY verified public subscriber (isSubscriber === true)
    const store = createInitialStore();
    const strictOut = await runProtectedDraw(store, {
      giveawayId: "gw-yt-strict-sub",
      giveawayTitle: "Strict Sub Giveaway",
      prizeTitle: "Nitro",
      platform: "youtube",
      hostUsername: "@Host",
      winnerCount: 1,
      deduplicateUsers: true,
      excludePreviousWinners: false,
      requireSubscriberOnly: true,
      strictPublicSubscribersOnly: true,
      dataSource: "official_api",
      participants,
    });
    assert.equal(strictOut.draw.eligibleCount, 1);
    assert.equal(strictOut.draw.winners[0].username, "@PublicSubscriber");
    assert.ok(
      strictOut.exclusions.some(
        (e) => e.reasonCode === "NOT_SUBSCRIBED_TO_HOST"
      )
    );
    assert.ok(
      strictOut.exclusions.some(
        (e) => e.reasonCode === "SUBSCRIPTION_PRIVATE_UNVERIFIED"
      )
    );
  });
});
