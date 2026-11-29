import { NextResponse, type NextRequest } from "next/server";

export const IG_TOKEN_COOKIE = "luckyarena_ig_token";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const errDesc = searchParams.get("error_description") || searchParams.get("error");
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    `${request.nextUrl.protocol}//${request.nextUrl.host}`;

  if (errDesc || !code) {
    return NextResponse.redirect(
      `${appUrl}/giveaways/instagram?ig_error=${encodeURIComponent(
        errDesc || "Meta OAuth was cancelled."
      )}`
    );
  }

  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  const redirectUri =
    process.env.META_REDIRECT_URI || `${appUrl}/api/auth/instagram/callback`;

  if (!appId || !appSecret) {
    return NextResponse.redirect(
      `${appUrl}/giveaways/instagram?ig_error=${encodeURIComponent(
        "META_APP_ID or META_APP_SECRET is not configured on the server."
      )}`
    );
  }

  try {
    const tokenParams = new URLSearchParams({
      client_id: appId,
      client_secret: appSecret,
      redirect_uri: redirectUri,
      code,
    });

    const res = await fetch(
      `https://graph.facebook.com/v21.0/oauth/access_token?${tokenParams.toString()}`,
      { cache: "no-store" }
    );
    const data = await res.json();

    if (!res.ok || !data.access_token) {
      return NextResponse.redirect(
        `${appUrl}/giveaways/instagram?ig_error=${encodeURIComponent(
          data?.error?.message || "Failed to exchange Meta OAuth code."
        )}`
      );
    }

    const response = NextResponse.redirect(
      `${appUrl}/giveaways/instagram?ig=connected`
    );
    response.cookies.set(IG_TOKEN_COOKIE, data.access_token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Number(data.expires_in || 3600),
    });
    return response;
  } catch (err) {
    return NextResponse.redirect(
      `${appUrl}/giveaways/instagram?ig_error=${encodeURIComponent(
        err instanceof Error ? err.message : "OAuth callback failed."
      )}`
    );
  }
}
