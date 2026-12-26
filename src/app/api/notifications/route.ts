import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getSessionFromCookies } from "@/lib/auth";
import { appendAuditLog, readStore, writeStore } from "@/lib/store";
import type { NotificationItem } from "@/lib/types";

const DEFAULT_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "notif-welcome-1",
    category: "system",
    title: "LuckyArena Neon Esports Hub Live",
    message:
      "Explore Guess the Number Discord Giveaways, HD Trending Game Banners, and verified tournament brackets.",
    href: "/games",
    readByUserIds: [],
    createdAt: "2026-12-18T10:00:00.000Z",
  },
  {
    id: "notif-coc-1",
    category: "tournament",
    title: "CoC Town Hall 1v1 & 5v5 Clan Wars Open",
    message:
      "Verified clans can challenge rivals in the CoC Flagship Arena with real-time star and destruction scoring.",
    href: "/coc",
    readByUserIds: [],
    createdAt: "2026-12-18T09:00:00.000Z",
  },
];

export async function GET() {
  const session = await getSessionFromCookies();
  const store = await readStore();
  const viewerId = session?.userId || "guest";
  const all = (
    store.notifications && store.notifications.length > 0
      ? store.notifications
      : DEFAULT_NOTIFICATIONS
  ).filter((n) => !n.userId || n.userId === viewerId);

  const unreadCount = all.filter((n) => !n.readByUserIds.includes(viewerId)).length;

  return NextResponse.json({
    ok: true,
    notifications: all.slice(0, 25).map((n) => ({
      ...n,
      isRead: n.readByUserIds.includes(viewerId),
    })),
    unreadCount,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const title = String(body?.title || "").trim();
    const message = String(body?.message || "").trim();
    const category = (body?.category || "system") as NotificationItem["category"];
    const href = body?.href ? String(body.href) : undefined;

    if (!title || !message) {
      return NextResponse.json(
        { error: "Title and message are required." },
        { status: 400 }
      );
    }

    const session = await getSessionFromCookies();
    const store = await readStore();
    if (!store.notifications) store.notifications = [...DEFAULT_NOTIFICATIONS];

    const item: NotificationItem = {
      id: `notif-${randomUUID().slice(0, 8)}`,
      category,
      title,
      message,
      href,
      readByUserIds: [],
      createdAt: new Date().toISOString(),
    };

    const actorUser = session?.userId
      ? store.users.find((u) => u.id === session.userId)
      : undefined;
    store.notifications.unshift(item);
    await appendAuditLog(store, {
      actor: actorUser?.username || session?.userId || "admin",
      action: "NOTIFICATION_BROADCAST",
      entityType: "notification",
      entityId: item.id,
      summary: `Broadcasted ${category} notification "${title}".`,
    });
    await writeStore(store);

    return NextResponse.json({ ok: true, notification: item }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to post notification." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => ({}));
  const session = await getSessionFromCookies();
  const viewerId = session?.userId || "guest";
  const store = await readStore();
  if (!store.notifications) store.notifications = [...DEFAULT_NOTIFICATIONS];

  const markAll = Boolean(body?.markAll);
  const notificationId = String(body?.id || "");

  for (const n of store.notifications) {
    if (markAll || n.id === notificationId) {
      if (!n.readByUserIds.includes(viewerId)) {
        n.readByUserIds.push(viewerId);
      }
    }
  }
  await writeStore(store);
  return NextResponse.json({ ok: true });
}
