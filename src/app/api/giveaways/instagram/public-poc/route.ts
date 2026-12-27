import { NextResponse } from "next/server";
import { probeUnauthenticatedInstagramPost } from "@/lib/instagram-public-poc";

/**
 * Isolated Proof-of-Concept endpoint for testing unauthenticated public Instagram URL access.
 * Uses no cookies, no OAuth, no paid APIs, no private endpoints, and returns zero fabricated data.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const rawUrl = String(body?.url || "").trim();

    const probe = await probeUnauthenticatedInstagramPost(rawUrl);

    const status =
      probe.retrievalStatus === "invalid_url"
        ? 400
        : probe.retrievalStatus === "private_or_not_found"
        ? 404
        : probe.retrieved
        ? 200
        : 422;

    return NextResponse.json(probe, { status });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        retrieved: false,
        fetchedCount: 0,
        comments: [],
        retrievalStatus: "blocked_unauthenticated",
        error:
          err instanceof Error ? err.message : "Failed to run public Instagram probe.",
      },
      { status: 500 }
    );
  }
}
