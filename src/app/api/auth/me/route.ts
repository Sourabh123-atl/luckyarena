import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { resolveAuthenticatedUser } from "@/lib/supabase/sync-user";
import { readStore } from "@/lib/store";

export async function GET() {
  const session = await getSessionFromCookies();
  const store = await readStore();

  if (session) {
    const user = await resolveAuthenticatedUser(store, session.userId);
    if (user && !user.isSuspended) {
      return NextResponse.json({
        user: { ...user, passwordHash: undefined },
        authenticated: true,
      });
    }
  }

  return NextResponse.json({ user: null, authenticated: false });
}
