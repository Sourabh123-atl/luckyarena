import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { getSessionFromCookies } from "@/lib/auth";
import { resolveAuthenticatedUser } from "@/lib/supabase/sync-user";
import {
  IG_HOST_COOKIE,
  IG_TOKEN_COOKIE,
} from "@/app/api/auth/instagram/callback/route";
import { appendSecurityAuditLog, readStore, writeStore } from "@/lib/store";
import type { ConnectedAccount } from "@/lib/types";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session?.userId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const store = await readStore();
  const accounts = store.connectedAccounts.filter(
    (a) => a.userId === session.userId
  );

  // Check if any connected platformAccountId appears on another LuckyArena user
  const conflicts = accounts
    .filter((a) => a.platformAccountId)
    .map((a) => ({
      accountId: a.id,
      platform: a.platform,
      duplicateUsersCount: store.connectedAccounts.filter(
        (other) =>
          other.platform === a.platform &&
          other.platformAccountId === a.platformAccountId &&
          other.userId !== session.userId &&
          other.verificationStatus !== "revoked"
      ).length,
    }))
    .filter((c) => c.duplicateUsersCount > 0);

  return NextResponse.json({ accounts, conflicts });
}

export async function POST(request: Request) {
  try {
    const session = await getSessionFromCookies();
    if (!session?.userId) {
      return NextResponse.json(
        { error: "Sign in to link and verify social accounts." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const platform = String(body?.platform || "") as
      | "youtube"
      | "instagram"
      | "facebook";

    if (!["youtube", "instagram", "facebook"].includes(platform)) {
      return NextResponse.json(
        { error: "Supported platforms: youtube, instagram, facebook." },
        { status: 400 }
      );
    }

    const store = await readStore();
    const user = await resolveAuthenticatedUser(store, session.userId);
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    let handle = String(body?.handle || "").trim();
    let platformAccountId = body?.platformAccountId
      ? String(body.platformAccountId).trim()
      : undefined;
    let verificationStatus: ConnectedAccount["verificationStatus"] =
      "unavailable";
    let verificationSource = "none";

    // Never pretend an account was OAuth-verified when API/OAuth token isn't present
    if (platform === "instagram") {
      const cookieStore = await cookies();
      const igToken = cookieStore.get(IG_TOKEN_COOKIE)?.value;
      const igHost = cookieStore.get(IG_HOST_COOKIE)?.value;

      if (igToken) {
        if (igHost === "instagram") {
          const meRes = await fetch(
            `https://graph.instagram.com/v21.0/me?fields=user_id,username&access_token=${encodeURIComponent(
              igToken
            )}`,
            { cache: "no-store" }
          );
          const meData = await meRes.json();
          if (meRes.ok && meData?.user_id) {
            platformAccountId = String(meData.user_id);
            handle = meData.username ? `@${meData.username}` : handle;
            verificationStatus = "verified_oauth";
            verificationSource = "instagram_oauth";
          }
        } else {
          const pagesRes = await fetch(
            `https://graph.facebook.com/v21.0/me/accounts?fields=instagram_business_account{id,username}&access_token=${encodeURIComponent(
              igToken
            )}`,
            { cache: "no-store" }
          );
          const pagesData = await pagesRes.json();
          const igAcc = (pagesData.data || []).find(
            (p: {
              instagram_business_account?: { id: string; username?: string };
            }) => p.instagram_business_account?.id
          )?.instagram_business_account;
          if (igAcc?.id) {
            platformAccountId = String(igAcc.id);
            handle = igAcc.username ? `@${igAcc.username}` : handle;
            verificationStatus = "verified_oauth";
            verificationSource = "meta_graph_oauth";
          }
        }
      } else {
        verificationStatus = "unavailable";
        verificationSource = "meta_oauth_not_connected";
      }
    } else if (platform === "youtube") {
      // YouTube Data API v3 can verify public channel existence by handle/ID when YOUTUBE_API_KEY is configured,
      // while full account ownership requires Google YouTube OAuth (marked honestly!).
      const ytKey = process.env.YOUTUBE_API_KEY;
      if (ytKey && handle) {
        const cleanHandle = handle.replace(/^@/, "");
        const lookupUrl = handle.startsWith("UC")
          ? `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${encodeURIComponent(
              cleanHandle
            )}&key=${encodeURIComponent(ytKey)}`
          : `https://www.googleapis.com/youtube/v3/channels?part=snippet&forHandle=${encodeURIComponent(
              cleanHandle
            )}&key=${encodeURIComponent(ytKey)}`;
        const chRes = await fetch(lookupUrl, { cache: "no-store" });
        const chData = await chRes.json();
        const ch = chData.items?.[0];
        if (ch?.id) {
          platformAccountId = ch.id;
          handle = ch.snippet?.customUrl || `@${ch.snippet?.title || cleanHandle}`;
          // Public channel resolved cleanly, but OAuth ownership requires Google OAuth
          verificationStatus = "self_reported";
          verificationSource = "youtube_channel_lookup_without_oauth";
        }
      }
    } else if (platform === "facebook") {
      verificationStatus = "unavailable";
      verificationSource = "facebook_oauth_not_connected";
    }

    if (!handle) {
      return NextResponse.json(
        { error: "Provide a valid handle or connect via official OAuth." },
        { status: 400 }
      );
    }

    // Check cross-account social duplication
    const conflictingLinks = platformAccountId
      ? store.connectedAccounts.filter(
          (a) =>
            a.platform === platform &&
            a.platformAccountId === platformAccountId &&
            a.userId !== user.id &&
            a.verificationStatus !== "revoked"
        )
      : store.connectedAccounts.filter(
          (a) =>
            a.platform === platform &&
            a.handle.toLowerCase() === handle.toLowerCase() &&
            a.userId !== user.id &&
            a.verificationStatus !== "revoked"
        );

    const nowIso = new Date().toISOString();
    const existing = store.connectedAccounts.find(
      (a) => a.userId === user.id && a.platform === platform
    );
    if (existing) {
      existing.handle = handle;
      existing.platformAccountId = platformAccountId || existing.platformAccountId;
      existing.verificationStatus = verificationStatus;
      existing.verificationSource = verificationSource;
      existing.verifiedAt =
        verificationStatus === "verified_oauth" ? nowIso : undefined;
      existing.status =
        verificationStatus === "verified_oauth" ? "connected" : "requires_reauth";
    } else {
      store.connectedAccounts.push({
        id: `conn-${randomUUID().slice(0, 6)}`,
        userId: user.id,
        platform,
        platformAccountId,
        handle,
        accountType:
          platform === "youtube"
            ? "YouTube Channel"
            : platform === "instagram"
            ? "Instagram Professional Account"
            : "Facebook Page / Profile",
        verificationStatus,
        verificationSource,
        verifiedAt: verificationStatus === "verified_oauth" ? nowIso : undefined,
        connectedAt: nowIso,
        status:
          verificationStatus === "verified_oauth" ? "connected" : "requires_reauth",
      });
    }

    if (conflictingLinks.length > 0) {
      if (!store.fraudDetectionEvents) store.fraudDetectionEvents = [];
      if (!store.fraudReviewCases) store.fraudReviewCases = [];
      if (!store.fraudReviewEvidence) store.fraudReviewEvidence = [];

      const eventId = `fev-${randomUUID().slice(0, 8)}`;
      const caseId = `case-${randomUUID().slice(0, 8)}`;
      const detail = `${platform.toUpperCase()} account (${
        platformAccountId || handle
      }) is already connected to ${conflictingLinks.length} other LuckyArena account(s).`;

      store.fraudDetectionEvents.unshift({
        id: eventId,
        userId: user.id,
        ruleId: "SOCIAL_DUPLICATE_CROSS_ACCOUNT",
        signalType: "social_duplication",
        severity: "HIGH",
        scoreDelta: 65,
        isWeakSignal: false,
        explanation: detail,
        evidence: {
          platform,
          platformAccountId,
          conflictingUserCount: conflictingLinks.length,
        },
        createdAt: nowIso,
      });

      store.fraudReviewCases.unshift({
        id: caseId,
        userId: user.id,
        handle,
        status: "open",
        riskLevel: "HIGH",
        riskScore: 65,
        summary: detail,
        createdAt: nowIso,
      });

      store.fraudReviewEvidence.unshift({
        id: `evi-${randomUUID().slice(0, 8)}`,
        caseId,
        eventId,
        signalType: "social_duplication",
        label: "SOCIAL_DUPLICATE_CROSS_ACCOUNT",
        detail,
        createdAt: nowIso,
      });
    }

    appendSecurityAuditLog(store, {
      actorUserId: user.id,
      actorUsername: user.username,
      actorRole: user.role,
      action: "SOCIAL_ACCOUNT_LINKED",
      targetType: "connected_social_account",
      targetId: platformAccountId || handle,
      metadata: {
        platform,
        verificationStatus,
        duplicateDetected: conflictingLinks.length > 0,
      },
    });
    await writeStore(store);

    return NextResponse.json({
      ok: true,
      verificationStatus,
      verificationSource,
      duplicateDetected: conflictingLinks.length > 0,
      message:
        conflictingLinks.length > 0
          ? "Account linked, but duplicate social account usage across multiple LuckyArena profiles was flagged for security review."
          : verificationStatus === "verified_oauth"
          ? `Verified ${platform} account ownership via official OAuth.`
          : `Saved ${platform} reference (${handle}). Official OAuth ownership verification is unavailable until ${platform} OAuth is completed.`,
      accounts: store.connectedAccounts.filter((a) => a.userId === user.id),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Social link failed." },
      { status: 500 }
    );
  }
}
