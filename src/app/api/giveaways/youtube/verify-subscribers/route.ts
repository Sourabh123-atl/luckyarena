import { NextResponse } from "next/server";
import { fetchWithRetry } from "@/lib/http-retry";

type SubCheckStatus =
  | "subscribed"
  | "not_subscribed"
  | "private_subscriptions"
  | "unavailable";

interface SubVerifyEntry {
  status: SubCheckStatus;
  isSubscriber?: boolean;
}

const CHANNEL_ID_REGEX = /^UC[a-zA-Z0-9_-]{20,30}$/;

/**
 * Verifies whether YouTube commenters with public subscriptions follow `hostChannelId`
 * via the official YouTube Data API v3 `subscriptions.list` endpoint.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const hostChannelId = String(body?.hostChannelId || "").trim();
    const rawChannelIds: unknown[] = Array.isArray(body?.channelIds)
      ? body.channelIds
      : [];

    if (!CHANNEL_ID_REGEX.test(hostChannelId)) {
      return NextResponse.json(
        { error: "Valid hostChannelId (UC...) is required to check subscriptions." },
        { status: 400 }
      );
    }

    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          configured: false,
          error: "YOUTUBE_API_KEY is not configured on this server.",
        },
        { status: 400 }
      );
    }

    const uniqueChannelIds = Array.from(
      new Set(
        rawChannelIds
          .map((id) => String(id || "").trim())
          .filter((id) => CHANNEL_ID_REGEX.test(id))
      )
    ).slice(0, 100);

    const results: Record<string, SubVerifyEntry> = {};
    let subscribed = 0;
    let notSubscribed = 0;
    let privateSubs = 0;
    let quotaExceeded = false;

    const batchSize = 8;
    for (let i = 0; i < uniqueChannelIds.length; i += batchSize) {
      if (quotaExceeded) break;
      const chunk = uniqueChannelIds.slice(i, i + batchSize);

      await Promise.all(
        chunk.map(async (chId) => {
          if (chId === hostChannelId) {
            results[chId] = { status: "subscribed", isSubscriber: true };
            subscribed += 1;
            return;
          }

          try {
            const url = `https://www.googleapis.com/youtube/v3/subscriptions?part=id&channelId=${encodeURIComponent(
              chId
            )}&forChannelId=${encodeURIComponent(
              hostChannelId
            )}&key=${encodeURIComponent(apiKey)}`;

            const res = await fetchWithRetry(url);
            if (res.ok) {
              const json = (await res.json()) as { items?: unknown[] };
              if (Array.isArray(json.items) && json.items.length > 0) {
                results[chId] = { status: "subscribed", isSubscriber: true };
                subscribed += 1;
              } else {
                results[chId] = {
                  status: "not_subscribed",
                  isSubscriber: false,
                };
                notSubscribed += 1;
              }
              return;
            }

            const errJson = await res.json().catch(() => null);
            const reason = String(errJson?.error?.errors?.[0]?.reason || "");
            if (reason === "quotaExceeded") {
              quotaExceeded = true;
              results[chId] = { status: "unavailable" };
              return;
            }

            if (res.status === 403 || reason === "subscriptionForbidden") {
              results[chId] = { status: "private_subscriptions" };
              privateSubs += 1;
              return;
            }

            results[chId] = { status: "unavailable" };
          } catch {
            results[chId] = { status: "unavailable" };
          }
        })
      );
    }

    return NextResponse.json({
      configured: true,
      hostChannelId,
      results,
      summary: {
        checked: Object.keys(results).length,
        subscribed,
        notSubscribed,
        privateSubs,
        quotaExceeded,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to verify YouTube subscriptions.",
      },
      { status: 500 }
    );
  }
}
