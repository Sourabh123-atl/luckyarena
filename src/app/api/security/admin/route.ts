import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import {
  DEFAULT_GIVEAWAY_RULES,
  appendSecurityAuditLog,
  readStore,
  writeStore,
} from "@/lib/store";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "admin" && session.role !== "organizer")) {
    return NextResponse.json(
      { error: "Administrator or organizer privileges required." },
      { status: 403 }
    );
  }

  const store = await readStore();
  const entries = store.giveawayEntries || [];
  const verifications = store.participantVerifications || [];
  const cases = store.fraudReviewCases || [];
  const events = store.fraudDetectionEvents || [];
  const evidence = store.fraudReviewEvidence || [];
  const socialAccounts = store.connectedAccounts || [];
  const winnerVerifications = store.winnerVerifications || [];
  const snapshots = store.giveawayEligibilitySnapshots || [];
  const exclusions = store.giveawayExclusions || [];
  const sessions = store.securitySessions || [];

  // Identify social accounts linked across multiple LuckyArena users
  const socialGroups = new Map<string, Set<string>>();
  for (const acc of socialAccounts) {
    const key = `${acc.platform}:${(
      acc.platformAccountId || acc.handle
    ).toLowerCase()}`;
    if (!socialGroups.has(key)) socialGroups.set(key, new Set());
    socialGroups.get(key)!.add(acc.userId);
  }
  const duplicateSocialAccounts = Array.from(socialGroups.values()).filter(
    (s) => s.size > 1
  ).length;

  const verifiedParticipants = verifications.filter(
    (v) => v.emailVerified
  ).length;
  const unverifiedParticipants = Math.max(
    0,
    store.users.length - verifiedParticipants
  );

  const metrics = {
    totalParticipants: store.users.length + entries.length,
    verifiedParticipants,
    unverifiedParticipants,
    duplicateSocialAccounts,
    duplicateEntries:
      exclusions.filter((e) => e.reasonCode.includes("DUPLICATE")).length +
      events.filter((e) => e.signalType.includes("duplicate")).length,
    suspiciousRegistrations: events.filter(
      (e) =>
        e.ruleId === "NET_EXCESSIVE_REGISTRATIONS" ||
        e.ruleId === "SESS_MULTI_ACCOUNT_SWITCH"
    ).length,
    botActivityAlerts: events.filter((e) =>
      e.ruleId.startsWith("BOT_")
    ).length,
    accountsPendingVerification: verifications.filter((v) => !v.emailVerified)
      .length,
    entriesOnHold: entries.filter((e) => e.status === "held").length,
    confirmedViolations:
      cases.filter(
        (c) => c.status === "rejected" || c.status === "appeal_denied"
      ).length + store.users.filter((u) => u.isSuspended).length,
  };

  return NextResponse.json({
    metrics,
    defaultRules: store.defaultGiveawayRules || DEFAULT_GIVEAWAY_RULES,
    campaigns: store.giveawayCampaigns || [],
    reviewCases: cases,
    evidence,
    events: events.slice(0, 60),
    entries: entries.slice(0, 80),
    winnerVerifications: winnerVerifications.slice(0, 40),
    snapshots: snapshots.slice(0, 20),
    exclusions: exclusions.slice(0, 50),
    sessionsSummary: {
      totalActiveSessions: sessions.filter((s) => !s.isRevoked).length,
      sharedSessions: sessions.filter((s) => s.switchedAccountsCount > 0)
        .length,
    },
    securityAuditLogs: (store.securityAuditLogs || []).slice(0, 80),
    users: store.users.map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      role: u.role,
      isVerified: u.isVerified,
      isSuspended: Boolean(u.isSuspended),
      createdAt: u.createdAt,
    })),
  });
}

export async function PATCH(request: Request) {
  try {
    const session = await getSessionFromCookies();
    if (
      !session ||
      (session.role !== "admin" && session.role !== "organizer")
    ) {
      return NextResponse.json(
        { error: "Administrator or organizer privileges required." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const action = String(body?.action || "");
    const reason = String(body?.reason || "").trim();
    const store = await readStore();
    const actor = store.users.find((u) => u.id === session.userId);
    const nowIso = new Date().toISOString();

    if (action === "update_rules") {
      store.defaultGiveawayRules = {
        ...(store.defaultGiveawayRules || DEFAULT_GIVEAWAY_RULES),
        ...(body?.rules || {}),
      };
      appendSecurityAuditLog(store, {
        actorUserId: session.userId,
        actorUsername: actor?.username || session.userId,
        actorRole: session.role,
        action: "ADMIN_RULES_UPDATED",
        targetType: "giveaway_rule_config",
        targetId: "default",
        reason: reason || "Updated default platform giveaway anti-fraud rules.",
        metadata: { rules: store.defaultGiveawayRules },
      });
      await writeStore(store);
      return NextResponse.json({
        ok: true,
        defaultRules: store.defaultGiveawayRules,
      });
    }

    if (
      [
        "request_verification",
        "release_entry",
        "reject_entry",
        "resolve_appeal",
      ].includes(action)
    ) {
      const targetCase = (store.fraudReviewCases || []).find(
        (c) => c.id === body?.caseId
      );
      if (!targetCase) {
        return NextResponse.json(
          { error: "Review case not found." },
          { status: 404 }
        );
      }

      if (!reason && action === "reject_entry") {
        return NextResponse.json(
          { error: "An audit reason is required when rejecting an entry." },
          { status: 400 }
        );
      }

      const linkedEntry = targetCase.entryId
        ? (store.giveawayEntries || []).find(
            (e) => e.id === targetCase.entryId
          )
        : undefined;

      if (action === "request_verification") {
        targetCase.status = "additional_verification_requested";
        targetCase.adminDecision = "Requested additional verification";
      } else if (action === "release_entry") {
        targetCase.status = "released";
        targetCase.adminDecision = "Released entry after verification review";
        if (linkedEntry) linkedEntry.status = "eligible";
      } else if (action === "reject_entry") {
        targetCase.status = "rejected";
        targetCase.adminDecision = "Rejected confirmed duplicate/fraud entry";
        if (linkedEntry) linkedEntry.status = "rejected";
      } else if (action === "resolve_appeal") {
        const approve = Boolean(body?.approve);
        targetCase.status = approve ? "appeal_approved" : "appeal_denied";
        targetCase.adminDecision = approve
          ? "Appeal approved; entry eligibility restored"
          : "Appeal denied after evidence verification";
        if (linkedEntry) {
          linkedEntry.status = approve ? "eligible" : "rejected";
        }
      }

      targetCase.adminReason =
        reason || targetCase.adminDecision || "Reviewed by administrator.";
      targetCase.decidedBy = actor?.username || session.userId;
      targetCase.decidedAt = nowIso;

      appendSecurityAuditLog(store, {
        actorUserId: session.userId,
        actorUsername: actor?.username || session.userId,
        actorRole: session.role,
        action: `ADMIN_${action.toUpperCase()}`,
        targetType: "fraud_review_case",
        targetId: targetCase.id,
        reason: targetCase.adminReason,
      });
      await writeStore(store);
      return NextResponse.json({ ok: true, reviewCase: targetCase });
    }

    if (action === "suspend_account" || action === "restore_account") {
      if (session.role !== "admin") {
        return NextResponse.json(
          { error: "Only administrators can suspend or restore accounts." },
          { status: 403 }
        );
      }
      const targetUser = store.users.find((u) => u.id === body?.userId);
      if (!targetUser) {
        return NextResponse.json({ error: "User not found." }, { status: 404 });
      }
      if (!reason) {
        return NextResponse.json(
          { error: "A documented reason is required for account suspension changes." },
          { status: 400 }
        );
      }
      targetUser.isSuspended = action === "suspend_account";
      appendSecurityAuditLog(store, {
        actorUserId: session.userId,
        actorUsername: actor?.username || session.userId,
        actorRole: session.role,
        action:
          action === "suspend_account"
            ? "ADMIN_ACCOUNT_SUSPENDED"
            : "ADMIN_ACCOUNT_RESTORED",
        targetType: "user",
        targetId: targetUser.id,
        reason,
      });
      await writeStore(store);
      return NextResponse.json({ ok: true });
    }

    if (action === "verify_winner" || action === "disqualify_winner") {
      const wv = (store.winnerVerifications || []).find(
        (w) => w.id === body?.winnerVerificationId
      );
      if (!wv) {
        return NextResponse.json(
          { error: "Winner verification record not found." },
          { status: 404 }
        );
      }
      wv.status = action === "verify_winner" ? "verified" : "disqualified";
      wv.postCheckPassed = action === "verify_winner";
      wv.notes = reason || wv.notes;
      wv.verifiedBy = actor?.username || session.userId;
      wv.verifiedAt = nowIso;

      appendSecurityAuditLog(store, {
        actorUserId: session.userId,
        actorUsername: actor?.username || session.userId,
        actorRole: session.role,
        action: `ADMIN_${action.toUpperCase()}`,
        targetType: "winner_verification",
        targetId: wv.id,
        reason: wv.notes,
      });
      await writeStore(store);
      return NextResponse.json({ ok: true, winnerVerification: wv });
    }

    return NextResponse.json(
      { error: "Unsupported security admin action." },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Security admin operation failed.",
      },
      { status: 500 }
    );
  }
}
