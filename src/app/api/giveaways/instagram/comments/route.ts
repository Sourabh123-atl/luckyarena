import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getIntegrationStatus } from "@/lib/env";
import { IG_TOKEN_COOKIE } from "@/app/api/auth/instagram/callback/route";

export async function GET() {
  const status = getIntegrationStatus();
  const cookieStore = await cookies();
  const hasToken = Boolean(cookieStore.get(IG_TOKEN_COOKIE)?.value);

  if (!status.metaInstagram) {
    return NextResponse.json({
      configured: false,
      connected: false,
      message:
        "META_APP_ID and META_APP_SECRET are not configured. Official Instagram comment retrieval requires Meta OAuth for eligible Professional (Creator/Business) accounts. Use CSV upload or manual participant import as fallback.",
    });
  }

  const redirectUri =
    process.env.META_REDIRECT_URI ||
    `${status.appUrl}/api/auth/instagram/callback`;
  const authUrl = `https://www.facebook.com/v21.0/dialog/oauth?client_id=${encodeURIComponent(
    process.env.META_APP_ID!
  )}&redirect_uri=${encodeURIComponent(
    redirectUri
  )}&scope=instagram_basic,instagram_manage_comments,pages_show_list&response_type=code`;

  return NextResponse.json({
    configured: true,
    connected: hasToken,
    oauthUrl: authUrl,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const mediaId = String(body?.mediaId || "").trim();
    const cookieStore = await cookies();
    const accessToken =
      String(body?.accessToken || "").trim() ||
      cookieStore.get(IG_TOKEN_COOKIE)?.value ||
      "";

    if (!process.env.META_APP_ID || !process.env.META_APP_SECRET) {
      return NextResponse.json({
        configured: false,
        message:
          "Meta Graph API credentials are not configured on the server. Import comments via CSV or manual entry below.",
      });
    }

    if (!mediaId || !accessToken) {
      return NextResponse.json(
        {
          configured: true,
          error:
            "Connect your Instagram Professional account via Meta OAuth and select a post first.",
        },
        { status: 400 }
      );
    }

    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(
        mediaId
      )}/comments?fields=id,text,username,timestamp&limit=100&access_token=${encodeURIComponent(
        accessToken
      )}`,
      { cache: "no-store" }
    );

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        {
          configured: true,
          error: `Instagram Graph API error (${res.status}): ${errText.slice(0, 180)}`,
        },
        { status: 502 }
      );
    }

    const data = await res.json();
    const comments = (data.data || []).map(
      (c: { id: string; username?: string; text?: string; timestamp?: string }) => ({
        id: c.id,
        externalCommentId: c.id,
        username: c.username ? `@${c.username}` : "@instagram_user",
        commentText: c.text || "",
        commentedAt: c.timestamp || new Date().toISOString(),
      })
    );

    return NextResponse.json({
      configured: true,
      comments,
      dataSource: "official_api",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch Instagram comments." },
      { status: 500 }
    );
  }
}
