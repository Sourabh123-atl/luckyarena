import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { fetchWithRetry } from "@/lib/http-retry";
import {
  IG_HOST_COOKIE,
  IG_TOKEN_COOKIE,
} from "@/app/api/auth/instagram/callback/route";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(IG_TOKEN_COOKIE)?.value;
  const hostPref = cookieStore.get(IG_HOST_COOKIE)?.value;

  if (!token) {
    return NextResponse.json({ connected: false, media: [] });
  }

  try {
    if (hostPref === "instagram") {
      const meRes = await fetch(
        `https://graph.instagram.com/v21.0/me?fields=user_id,username&access_token=${encodeURIComponent(
          token
        )}`,
        { cache: "no-store" }
      );
      const meData = await meRes.json();
      if (!meRes.ok || meData?.error) {
        return NextResponse.json(
          {
            connected: false,
            error:
              meData?.error?.message ||
              "Could not load Instagram Professional profile.",
          },
          { status: 400 }
        );
      }

      const mediaRes = await fetch(
        `https://graph.instagram.com/v21.0/me/media?fields=id,caption,media_type,permalink,shortcode,timestamp,comments_count&limit=25&access_token=${encodeURIComponent(
          token
        )}`,
        { cache: "no-store" }
      );
      const mediaData = await mediaRes.json();

      return NextResponse.json({
        connected: true,
        graphHost: "instagram",
        igUsername: meData.username ? `@${meData.username}` : null,
        media: mediaData.data || [],
      });
    }

    // 1. Find linked Facebook Pages with an Instagram Business/Creator Account
    const pagesRes = await fetch(
      `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(
        token
      )}`,
      { cache: "no-store" }
    );
    const pagesData = await pagesRes.json();
    if (!pagesRes.ok) {
      return NextResponse.json(
        {
          connected: false,
          error:
            pagesData?.error?.message ||
            "Could not load linked Instagram Professional account.",
        },
        { status: 400 }
      );
    }

    const igAccount = (pagesData.data || []).find(
      (p: { instagram_business_account?: { id: string; username?: string } }) =>
        p.instagram_business_account?.id
    )?.instagram_business_account;

    if (!igAccount) {
      return NextResponse.json({
        connected: true,
        igUsername: null,
        media: [],
        error:
          "No Instagram Professional (Creator/Business) account linked to your Facebook Page was found.",
      });
    }

    // 2. Fetch recent media for that Instagram Professional account
    const mediaRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(
        igAccount.id
      )}/media?fields=id,caption,media_type,permalink,shortcode,timestamp,comments_count&limit=25&access_token=${encodeURIComponent(
        token
      )}`,
      { cache: "no-store" }
    );
    const mediaData = await mediaRes.json();

    return NextResponse.json({
      connected: true,
      graphHost: "facebook",
      igUsername: igAccount.username ? `@${igAccount.username}` : null,
      media: mediaData.data || [],
    });
  } catch (err) {
    return NextResponse.json(
      {
        connected: false,
        error: err instanceof Error ? err.message : "Failed to load Instagram media.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const token = String(body?.accessToken || "").trim();
    if (!token) {
      return NextResponse.json(
        { error: "Paste a Meta / Instagram Graph API Access Token." },
        { status: 400 }
      );
    }

    // 1. Try Facebook Login linked Instagram Business/Creator account first
    const pagesRes = await fetchWithRetry(
      `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(
        token
      )}`
    );
    const pagesData = await pagesRes.json().catch(() => null);
    const igAccount =
      pagesRes.ok && !pagesData?.error
        ? (pagesData.data || []).find(
            (p: { instagram_business_account?: { id: string; username?: string } }) =>
              p.instagram_business_account?.id
          )?.instagram_business_account
        : undefined;

    let graphHost: "facebook" | "instagram" = "facebook";
    let igUsername: string | null = null;
    let media: unknown[] = [];

    if (igAccount?.id) {
      graphHost = "facebook";
      igUsername = igAccount.username ? `@${igAccount.username}` : null;
      const mediaRes = await fetchWithRetry(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(
          igAccount.id
        )}/media?fields=id,caption,media_type,permalink,shortcode,timestamp,comments_count&limit=25&access_token=${encodeURIComponent(
          token
        )}`
      );
      const mediaData = await mediaRes.json().catch(() => null);
      media = mediaData?.data || [];
    } else {
      // 2. Fallback: Direct Instagram Login Graph API (graph.instagram.com)
      const meRes = await fetchWithRetry(
        `https://graph.instagram.com/v21.0/me?fields=user_id,username&access_token=${encodeURIComponent(
          token
        )}`
      );
      const meData = await meRes.json().catch(() => null);
      if (!meRes.ok || meData?.error || !meData?.user_id) {
        const msg =
          meData?.error?.message ||
          pagesData?.error?.message ||
          "Could not verify this token with Instagram or Facebook Graph API.";
        return NextResponse.json({ connected: false, error: msg }, { status: 400 });
      }
      graphHost = "instagram";
      igUsername = meData.username ? `@${meData.username}` : null;

      const mediaRes = await fetchWithRetry(
        `https://graph.instagram.com/v21.0/me/media?fields=id,caption,media_type,permalink,shortcode,timestamp,comments_count&limit=25&access_token=${encodeURIComponent(
          token
        )}`
      );
      const mediaData = await mediaRes.json().catch(() => null);
      media = mediaData?.data || [];
    }

    const response = NextResponse.json({
      connected: true,
      graphHost,
      igUsername,
      media,
    });
    response.cookies.set(IG_TOKEN_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    response.cookies.set(IG_HOST_COOKIE, graphHost, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch (err) {
    return NextResponse.json(
      {
        connected: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to verify Instagram access token.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(IG_TOKEN_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  response.cookies.set(IG_HOST_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
