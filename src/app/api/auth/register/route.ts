import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import {
  SESSION_COOKIE_NAME,
  hashPassword,
  signSessionToken,
} from "@/lib/auth";
import { appendAuditLog, readStore, writeStore } from "@/lib/store";
import type { UserProfile } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = String(body?.username || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "");
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    const displayName = String(body?.displayName || username).trim();

    if (!username || !email || password.length < 8) {
      return NextResponse.json(
        {
          error:
            "Provide a valid username, email, and password (minimum 8 characters).",
        },
        { status: 400 }
      );
    }

    const store = await readStore();
    if (
      store.users.some(
        (u) => u.email.toLowerCase() === email || u.username === username
      )
    ) {
      return NextResponse.json(
        { error: "An account with that email or username already exists." },
        { status: 409 }
      );
    }

    const newUser: UserProfile = {
      id: `usr-${randomUUID().slice(0, 8)}`,
      username,
      displayName: displayName || username,
      email,
      passwordHash: hashPassword(password),
      bio: "LuckyArena Player & Creator",
      role: "organizer",
      isVerified: true,
      planTier: "free",
      createdAt: new Date().toISOString(),
    };

    store.users.push(newUser);
    await appendAuditLog(store, {
      actor: newUser.username,
      action: "USER_REGISTERED",
      entityType: "user",
      entityId: newUser.id,
      summary: `Registered account @${newUser.username} (${newUser.email}).`,
    });
    await writeStore(store);

    const token = signSessionToken({
      userId: newUser.id,
      role: newUser.role,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    const safeUser = { ...newUser, passwordHash: undefined };
    const response = NextResponse.json({ user: safeUser }, { status: 201 });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed." },
      { status: 500 }
    );
  }
}
