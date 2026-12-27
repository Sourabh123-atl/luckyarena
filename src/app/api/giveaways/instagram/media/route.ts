import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { fetchWithRetry } from "@/lib/http-retry";
import { resolveInstagramAccountFromToken } from "@/lib/instagram-oauth";
import {
  IG_HOST_COOKIE,
  IG_TOKEN_COOKIE,
} from "@/app/api/auth/instagram/callback/route";

async function loadRecentMediaForToken(
  token: string,
  hostPref?: string
) {
  const resolved = await resolveInstagramAccountFromToken(token, hostPref);
  if (resolved.tokenExpired) {
    return {
      connected: false as const,
      tokenExpired: true as const,
      media: [] as unknown[],
      error:
        resolved.error ||
        "Instagram access token expired. Click Connect Instagram again.",
    };
  }
  if (!resolved.account) {
    return {
      connected: true as const,
      igUsername: null,
      media: [] as unknown[],
      error:
        resolved.error ||
        "No Instagram Professional account linked to this token was found.",
    };
  }

  const { account } = resolved;
  const mediaRes = await fetchWithRetry(
    `${account.graphBase}/${account.mediaEdge}?fields=id,caption,media_type,permalink,shortcode,timestamp,comments_count&limit=25&access_token=${encodeURIComponent(
      token
    )}`
  );
  const mediaData = await mediaRes.json().catch(() => null);

  return {
    connected: true as const,
    graphHost: account.graphHost,
    igUsername: account.username || null,
    media: mediaData?.data || [],
  };
}

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(IG_TOKEN_COOKIE)?.value;
  const hostPref = cookieStore.get(IG_HOST_COOKIE)?.value;

  if (!token) {
    return NextResponse.json({ connected: false, media: [] });
  }

  try {
    const result = await loadRecentMediaForToken(token, hostPref);
    const res = NextResponse.json(result, {
      status: result.tokenExpired ? 401 : 200,
    });
    if (result.tokenExpired) {
      res.cookies.set(IG_TOKEN_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
      res.cookies.set(IG_HOST_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
    }
    return res;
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

    const result = await loadRecentMediaForToken(token);
    if (!result.connected || !result.graphHost) {
      return NextResponse.json(
        { connected: false, error: result.error },
        { status: 400 }
      );
    }

    const response = NextResponse.json({
      connected: true,
      graphHost: result.graphHost,
      igUsername: result.igUsername,
      media: result.media,
    });
    response.cookies.set(IG_TOKEN_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    response.cookies.set(IG_HOST_COOKIE, result.graphHost, {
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
