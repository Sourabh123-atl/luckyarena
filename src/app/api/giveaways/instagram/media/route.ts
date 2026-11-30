import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { IG_TOKEN_COOKIE } from "@/app/api/auth/instagram/callback/route";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(IG_TOKEN_COOKIE)?.value;

  if (!token) {
    return NextResponse.json({ connected: false, media: [] });
  }

  try {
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

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(IG_TOKEN_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
