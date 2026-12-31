import { createHmac, timingSafeEqual } from "node:crypto";
import { fetchWithRetry } from "./http-retry";

export interface ResolvedInstagramAccount {
  id: string;
  username?: string;
  graphHost: "facebook" | "instagram";
  graphBase: string;
  mediaEdge: string;
  source:
    | "page"
    | "assigned_instagram"
    | "client_business"
    | "unified_debug_token"
    | "business_owned"
    | "instagram_login";
}

function buildAppSecretProof(accessToken: string): string | null {
  const secret = process.env.META_APP_SECRET;
  if (!secret || !accessToken) return null;
  return createHmac("sha256", secret).update(accessToken).digest("hex");
}

function withFbAuth(url: string, accessToken: string): string {
  const sep = url.includes("?") ? "&" : "?";
  const proof = buildAppSecretProof(accessToken);
  return `${url}${sep}access_token=${encodeURIComponent(accessToken)}${
    proof ? `&appsecret_proof=${encodeURIComponent(proof)}` : ""
  }`;
}

export function isMetaTokenExpired(
  status: number,
  errPayload?: { error?: { code?: number; error_subcode?: number } } | null
): boolean {
  const code = errPayload?.error?.code;
  const sub = errPayload?.error?.error_subcode;
  return status === 401 || code === 190 || sub === 463 || sub === 467;
}

export function extractIgAccountIdFromDebugScopes(
  granularScopes?: Array<{ scope?: string; target_ids?: string[] }>
): string | null {
  for (const entry of granularScopes || []) {
    if (
      entry.scope?.startsWith("instagram") &&
      Array.isArray(entry.target_ids)
    ) {
      for (const tid of entry.target_ids) {
        if (tid) return String(tid);
      }
    }
  }
  return null;
}

/**
 * Resolves the connected Instagram Professional account & Graph endpoint for either:
 * 1) Facebook Login for Business / Unified Login (EAA... tokens via graph.facebook.com)
 *    - Page-linked `instagram_business_account` via `/me/accounts`
 *    - Direct Instagram account assets selected in Unified Login (`debug_token.granular_scopes[].target_ids`)
 *    - Business-owned IG accounts via `/me/businesses`
 * 2) Direct Instagram Login API (IG... tokens via graph.instagram.com)
 */
export async function resolveInstagramAccountFromToken(
  accessToken: string,
  hostHint?: "facebook" | "instagram" | string
): Promise<{
  account?: ResolvedInstagramAccount;
  tokenExpired?: boolean;
  error?: string;
}> {
  const isLikelyFacebookToken =
    accessToken.startsWith("EAA") || hostHint === "facebook";
  const isLikelyInstagramToken =
    !accessToken.startsWith("EAA") && hostHint === "instagram";

  // Try Direct Instagram Login first ONLY if token isn't an EAA... Facebook Graph token
  if (isLikelyInstagramToken) {
    const meRes = await fetchWithRetry(
      `https://graph.instagram.com/v21.0/me?fields=user_id,username&access_token=${encodeURIComponent(
        accessToken
      )}`
    );
    const meData = await meRes.json().catch(() => null);
    if (isMetaTokenExpired(meRes.status, meData)) {
      return { tokenExpired: true, error: meData?.error?.message };
    }
    if (meRes.ok && meData?.user_id) {
      return {
        account: {
          id: String(meData.user_id),
          username: meData.username ? `@${meData.username}` : undefined,
          graphHost: "instagram",
          graphBase: "https://graph.instagram.com/v21.0",
          mediaEdge: "me/media",
          source: "instagram_login",
        },
      };
    }
  }

  // Try Facebook Graph API flows (Classic Page Link + Meta Unified Login System-User)
  const pagesRes = await fetchWithRetry(
    withFbAuth(
      "https://graph.facebook.com/v21.0/me/accounts?fields=id,name,instagram_business_account{id,username}",
      accessToken
    )
  );
  const pagesData = await pagesRes.json().catch(() => null);
  if (isMetaTokenExpired(pagesRes.status, pagesData)) {
    return { tokenExpired: true, error: pagesData?.error?.message };
  }

  const pageIg =
    pagesRes.ok && !pagesData?.error
      ? (pagesData.data || []).find(
          (p: { instagram_business_account?: { id: string; username?: string } }) =>
            p.instagram_business_account?.id
        )?.instagram_business_account
      : undefined;

  if (pageIg?.id) {
    return {
      account: {
        id: String(pageIg.id),
        username: pageIg.username ? `@${pageIg.username}` : undefined,
        graphHost: "facebook",
        graphBase: "https://graph.facebook.com/v21.0",
        mediaEdge: `${encodeURIComponent(pageIg.id)}/media`,
        source: "page",
      },
    };
  }

  // Unified Login System-User edge: `/me/assigned_instagram_accounts`
  const assignedRes = await fetchWithRetry(
    withFbAuth(
      "https://graph.facebook.com/v21.0/me/assigned_instagram_accounts?fields=id,username",
      accessToken
    )
  );
  const assignedData = await assignedRes.json().catch(() => null);
  const assignedIg =
    assignedRes.ok && Array.isArray(assignedData?.data)
      ? (assignedData.data[0] as { id?: string; username?: string } | undefined)
      : undefined;

  if (assignedIg?.id) {
    return {
      account: {
        id: String(assignedIg.id),
        username: assignedIg.username ? `@${assignedIg.username}` : undefined,
        graphHost: "facebook",
        graphBase: "https://graph.facebook.com/v21.0",
        mediaEdge: `${encodeURIComponent(assignedIg.id)}/media`,
        source: "assigned_instagram",
      },
    };
  }

  // Business Integration System User client_business_id edge
  const meFbRes = await fetchWithRetry(
    withFbAuth(
      "https://graph.facebook.com/v21.0/me?fields=id,name,client_business_id",
      accessToken
    )
  );
  const meFbData = await meFbRes.json().catch(() => null);
  const clientBizId = meFbData?.client_business_id
    ? String(meFbData.client_business_id)
    : null;
  if (clientBizId) {
    const bizIgRes = await fetchWithRetry(
      withFbAuth(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(
          clientBizId
        )}/owned_instagram_accounts?fields=id,username`,
        accessToken
      )
    );
    const bizIgData = await bizIgRes.json().catch(() => null);
    const bizIg =
      bizIgRes.ok && Array.isArray(bizIgData?.data)
        ? (bizIgData.data[0] as { id?: string; username?: string } | undefined)
        : undefined;
    if (bizIg?.id) {
      return {
        account: {
          id: String(bizIg.id),
          username: bizIg.username ? `@${bizIg.username}` : undefined,
          graphHost: "facebook",
          graphBase: "https://graph.facebook.com/v21.0",
          mediaEdge: `${encodeURIComponent(bizIg.id)}/media`,
          source: "client_business",
        },
      };
    }
  }

  // Meta Unified Login (config_id) selects Instagram Account IDs in granular_scopes[].target_ids
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  if (appId && appSecret) {
    const appToken = `${appId}|${appSecret}`;
    const debugRes = await fetchWithRetry(
      `https://graph.facebook.com/v21.0/debug_token?input_token=${encodeURIComponent(
        accessToken
      )}&access_token=${encodeURIComponent(appToken)}`
    );
    const debugJson = await debugRes.json().catch(() => null);
    const debugData = debugJson?.data as
      | {
          is_valid?: boolean;
          granular_scopes?: Array<{ scope?: string; target_ids?: string[] }>;
        }
      | undefined;

    if (debugData?.is_valid === false) {
      return {
        tokenExpired: true,
        error: "Your Meta OAuth access token expired or is no longer valid.",
      };
    }

    const targetId = extractIgAccountIdFromDebugScopes(
      debugData?.granular_scopes
    );

    if (targetId) {
      const profileRes = await fetchWithRetry(
        withFbAuth(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(
            targetId
          )}?fields=id,username`,
          accessToken
        )
      );
      const profileData = await profileRes.json().catch(() => null);
      return {
        account: {
          id: targetId,
          username: profileData?.username ? `@${profileData.username}` : undefined,
          graphHost: "facebook",
          graphBase: "https://graph.facebook.com/v21.0",
          mediaEdge: `${encodeURIComponent(targetId)}/media`,
          source: "unified_debug_token",
        },
      };
    }
  }

  // Secondary Facebook Business fallback: `/me/businesses`
  const bizRes = await fetchWithRetry(
    withFbAuth(
      "https://graph.facebook.com/v21.0/me/businesses?fields=id,name,owned_instagram_accounts{id,username},client_instagram_accounts{id,username}",
      accessToken
    )
  );
  const bizData = await bizRes.json().catch(() => null);
  if (bizRes.ok && Array.isArray(bizData?.data)) {
    for (const biz of bizData.data as Array<{
      owned_instagram_accounts?: { data?: Array<{ id: string; username?: string }> };
      client_instagram_accounts?: { data?: Array<{ id: string; username?: string }> };
    }>) {
      const foundIg =
        biz.owned_instagram_accounts?.data?.[0] ||
        biz.client_instagram_accounts?.data?.[0];
      if (foundIg?.id) {
        return {
          account: {
            id: String(foundIg.id),
            username: foundIg.username ? `@${foundIg.username}` : undefined,
            graphHost: "facebook",
            graphBase: "https://graph.facebook.com/v21.0",
            mediaEdge: `${encodeURIComponent(foundIg.id)}/media`,
            source: "business_owned",
          },
        };
      }
    }
  }

  // Only attempt graph.instagram.com if token does NOT start with Facebook's EAA prefix
  if (!isLikelyFacebookToken) {
    const meRes = await fetchWithRetry(
      `https://graph.instagram.com/v21.0/me?fields=user_id,username&access_token=${encodeURIComponent(
        accessToken
      )}`
    );
    const meData = await meRes.json().catch(() => null);
    if (isMetaTokenExpired(meRes.status, meData)) {
      return { tokenExpired: true, error: meData?.error?.message };
    }
    if (meRes.ok && meData?.user_id) {
      return {
        account: {
          id: String(meData.user_id),
          username: meData.username ? `@${meData.username}` : undefined,
          graphHost: "instagram",
          graphBase: "https://graph.instagram.com/v21.0",
          mediaEdge: "me/media",
          source: "instagram_login",
        },
      };
    }
    return {
      error:
        meData?.error?.message ||
        pagesData?.error?.message ||
        "No Instagram Professional account linked to this token was found.",
    };
  }

  return {
    error:
      pagesData?.error?.message ||
      "No Instagram Professional account was shared in Meta Login. Click Connect Instagram and select your Instagram account.",
  };
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, "base64");
}

/**
 * Verifies and decodes a Meta `signed_request` payload (used by Data Deletion callbacks).
 */
export function parseMetaSignedRequest(
  signedRequest: string,
  appSecret: string
): {
  valid: boolean;
  userId?: string;
  algorithm?: string;
  issuedAt?: number;
  error?: string;
} {
  const trimmed = String(signedRequest || "").trim();
  if (!trimmed || !appSecret) {
    return { valid: false, error: "Missing signed_request or appSecret." };
  }

  const parts = trimmed.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, error: "Malformed signed_request format." };
  }

  const [encodedSig, encodedPayload] = parts;
  let providedSig: Buffer;
  let data: { algorithm?: string; user_id?: string | number; issued_at?: number };

  try {
    providedSig = decodeBase64Url(encodedSig);
    data = JSON.parse(decodeBase64Url(encodedPayload).toString("utf8"));
  } catch {
    return { valid: false, error: "Unable to decode signed_request payload." };
  }

  if (String(data?.algorithm || "").toUpperCase() !== "HMAC-SHA256") {
    return { valid: false, error: "Unsupported signed_request algorithm." };
  }

  const expectedSig = createHmac("sha256", appSecret)
    .update(encodedPayload, "utf8")
    .digest();

  if (
    providedSig.length !== expectedSig.length ||
    !timingSafeEqual(providedSig, expectedSig)
  ) {
    return { valid: false, error: "Invalid signed_request signature." };
  }

  return {
    valid: true,
    userId: data.user_id !== undefined ? String(data.user_id) : undefined,
    algorithm: data.algorithm,
    issuedAt: typeof data.issued_at === "number" ? data.issued_at : undefined,
  };
}
