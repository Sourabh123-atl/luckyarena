import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getSessionFromCookies } from "@/lib/auth";
import { resolveAuthenticatedUser } from "@/lib/supabase/sync-user";
import { readStore, writeStore } from "@/lib/store";

export async function GET() {
  const session = await getSessionFromCookies();
  const store = await readStore();
  const user = session?.userId
    ? await resolveAuthenticatedUser(store, session.userId)
    : store.users[0] || null;
  const userId = user?.id;
  const accounts = userId
    ? store.connectedAccounts.filter((a) => a.userId === userId)
    : [];
  return NextResponse.json({
    user: user ? { ...user, passwordHash: undefined } : null,
    connectedAccounts: accounts,
  });
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const session = await getSessionFromCookies();
    const store = await readStore();
    const user = session?.userId
      ? await resolveAuthenticatedUser(store, session.userId)
      : store.users.find((u) => u.id === String(body?.userId || store.users[0]?.id));

    if (!user) {
      return NextResponse.json({ error: "User profile not found." }, { status: 404 });
    }

    if (typeof body?.displayName === "string" && body.displayName.trim()) {
      user.displayName = body.displayName.trim();
    }
    if (typeof body?.bio === "string") {
      user.bio = body.bio.trim();
    }

    if (body?.connectPlatform && body?.handle) {
      const platform = String(body.connectPlatform) as
        | "youtube"
        | "instagram"
        | "google"
        | "supercell";
      const handle = String(body.handle).trim();
      const existing = store.connectedAccounts.find(
        (a) => a.userId === user.id && a.platform === platform
      );
      if (existing) {
        existing.handle = handle;
        existing.status = "connected";
      } else {
        store.connectedAccounts.push({
          id: `conn-${randomUUID().slice(0, 6)}`,
          userId: user.id,
          platform,
          handle,
          accountType:
            platform === "supercell"
              ? "Clash of Clans Tag"
              : platform === "youtube"
              ? "YouTube Creator Channel"
              : "Social Account",
          connectedAt: new Date().toISOString(),
          status: "connected",
        });
      }
    }

    await writeStore(store);
    return NextResponse.json({
      user: { ...user, passwordHash: undefined },
      connectedAccounts: store.connectedAccounts.filter(
        (a) => a.userId === user.id
      ),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Profile update failed." },
      { status: 500 }
    );
  }
}
