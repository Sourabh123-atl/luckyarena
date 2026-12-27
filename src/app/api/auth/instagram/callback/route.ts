import { NextResponse, type NextRequest } from "next/server";

export const IG_TOKEN_COOKIE = "luckyarena_ig_token";
export const IG_HOST_COOKIE = "luckyarena_ig_host";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state") || "";
  const errDesc = searchParams.get("error_description") || searchParams.get("error");
  const vercelHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (vercelHost
      ? `https://${vercelHost}`
      : `${request.nextUrl.protocol}//${request.nextUrl.host}`);

  if (errDesc || !code) {
    return NextResponse.redirect(
      `${appUrl}/giveaways/instagram?ig_error=${encodeURIComponent(
        errDesc || "Instagram authorization was cancelled."
      )}`
    );
  }

  const redirectUri =
    process.env.META_REDIRECT_URI || `${appUrl}/api/auth/instagram/callback`;
  const isInstagramLogin = state === "ig_login";

  try {
    let accessToken = "";
    let maxAge = 3600;
    let graphHost: "facebook" | "instagram" = "facebook";

    if (isInstagramLogin) {
      const igAppId =
        process.env.INSTAGRAM_APP_ID || process.env.META_APP_ID;
      const igAppSecret =
        process.env.INSTAGRAM_APP_SECRET || process.env.META_APP_SECRET;

      if (!igAppId || !igAppSecret) {
        return NextResponse.redirect(
          `${appUrl}/giveaways/instagram?ig_error=${encodeURIComponent(
            "INSTAGRAM_APP_ID or INSTAGRAM_APP_SECRET is not configured on the server."
          )}`
        );
      }

      const form = new URLSearchParams({
        client_id: igAppId,
        client_secret: igAppSecret,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
        code,
      });

      const res = await fetch("https://api.instagram.com/oauth/access_token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
        cache: "no-store",
      });
      const data = await res.json();

      if (!res.ok || !data.access_token) {
        return NextResponse.redirect(
          `${appUrl}/giveaways/instagram?ig_error=${encodeURIComponent(
            data?.error_message ||
              data?.error?.message ||
              "Failed to exchange Instagram OAuth code."
          )}`
        );
      }

      accessToken = data.access_token;
      graphHost = "instagram";

      // Upgrade short-lived token to 60-day long-lived token when supported
      try {
        const longRes = await fetch(
          `https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(
            igAppSecret
          )}&access_token=${encodeURIComponent(accessToken)}`,
          { cache: "no-store" }
        );
        const longData = await longRes.json();
        if (longRes.ok && longData?.access_token) {
          accessToken = longData.access_token;
          maxAge = Number(longData.expires_in || 60 * 60 * 24 * 30);
        }
      } catch {
        // Keep short-lived token if long-lived exchange fails
      }
    } else {
      const appId = process.env.META_APP_ID;
      const appSecret = process.env.META_APP_SECRET;

      if (!appId || !appSecret) {
        return NextResponse.redirect(
          `${appUrl}/giveaways/instagram?ig_error=${encodeURIComponent(
            "META_APP_ID or META_APP_SECRET is not configured on the server."
          )}`
        );
      }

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

      accessToken = data.access_token;
      maxAge = Number(data.expires_in || 60 * 60 * 24 * 30);
      graphHost = "facebook";
    }

    const response = NextResponse.redirect(
      `${appUrl}/giveaways/instagram?ig=connected`
    );
    response.cookies.set(IG_TOKEN_COOKIE, accessToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge,
    });
    response.cookies.set(IG_HOST_COOKIE, graphHost, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge,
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
