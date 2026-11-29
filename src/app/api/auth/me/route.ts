import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { readStore } from "@/lib/store";

export async function GET() {
  const session = await getSessionFromCookies();
  const store = await readStore();

  if (session) {
    const user = store.users.find((u) => u.id === session.userId);
    if (user && !user.isSuspended) {
      return NextResponse.json({
        user: { ...user, passwordHash: undefined },
        authenticated: true,
      });
    }
  }

  return NextResponse.json({ user: null, authenticated: false });
}
