import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

const DEFAULT_VERIFY_TOKEN = "luckyarena_ig_verify_2026";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Meta Instagram Webhook Verification Handshake
 * Meta sends GET ?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode") || "";
  const token = searchParams.get("hub.verify_token") || "";
  const challenge = searchParams.get("hub.challenge") || "";

  const expectedToken =
    process.env.META_WEBHOOK_VERIFY_TOKEN?.trim() || DEFAULT_VERIFY_TOKEN;

  if (mode === "subscribe" && safeEqual(token, expectedToken) && challenge) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json(
    { error: "Invalid Meta webhook verification token." },
    { status: 403 }
  );
}

/**
 * Receives real-time Instagram comment/mention webhook events from Meta.
 * Verifies X-Hub-Signature-256 against META_APP_SECRET when configured.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const appSecret = process.env.META_APP_SECRET || process.env.INSTAGRAM_APP_SECRET;

  if (appSecret) {
    const signature = request.headers.get("x-hub-signature-256") || "";
    const expectedSig =
      "sha256=" +
      createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");

    if (!signature || !safeEqual(signature, expectedSig)) {
      return NextResponse.json(
        { error: "Invalid X-Hub-Signature-256 header." },
        { status: 401 }
      );
    }
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
