"use client";

import React from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink, Megaphone, Sparkles, Swords } from "lucide-react";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { formatShortDate } from "@/lib/utils";

interface NotificationViewItem {
  id: string;
  category: "tournament" | "giveaway" | "discord" | "system" | "match";
  title: string;
  message: string;
  href?: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell() {
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<NotificationViewItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const loadNotifications = React.useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setItems(data.notifications || []);
      setUnreadCount(Number(data.unreadCount || 0));
    } catch {
      // ignore transient offline polling
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    const sync = () => {
      fetch("/api/notifications", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || !data) return;
          setItems(data.notifications || []);
          setUnreadCount(Number(data.unreadCount || 0));
        })
        .catch(() => {});
    };
    sync();
    const timer = setInterval(sync, 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);

  const handleMarkAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    setItems((prev) => prev.map((i) => ({ ...i, isRead: true })));
    setUnreadCount(0);
  };

  const handleMarkOne = async (id: string) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, isRead: true } : i))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const renderIcon = (cat: NotificationViewItem["category"]) => {
    if (cat === "discord") return <DiscordIcon className="h-3.5 w-3.5 text-indigo-300" />;
    if (cat === "tournament" || cat === "match") {
      return <Swords className="h-3.5 w-3.5 text-[#00E5FF]" />;
    }
    if (cat === "giveaway") return <Sparkles className="h-3.5 w-3.5 text-[#FF3CAC]" />;
    return <Megaphone className="h-3.5 w-3.5 text-[#8B5CF6]" />;
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) void loadNotifications();
        }}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#232D4B] bg-[#111827] text-[#F8FAFC] transition-colors hover:border-[#00E5FF] hover:text-[#00E5FF]"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#FF3CAC] px-1 text-[10px] font-bold text-white shadow">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Live notifications"
          className="fixed top-16 right-3 left-3 z-50 rounded-2xl border border-[#232D4B] bg-[#0D111C] p-3 shadow-[0_24px_60px_-15px_rgba(8,10,18,0.95)] sm:absolute sm:top-full sm:right-0 sm:left-auto sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-[#232D4B] pb-2.5">
            <div>
              <p className="font-display text-xs font-bold tracking-wide text-[#F8FAFC] uppercase">
                Arena Alerts
              </p>
              <p className="text-[11px] text-[#A5AEC8]">
                {unreadCount} unread notifications
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 rounded-lg border border-[#232D4B] bg-[#111827] px-2.5 py-1 text-[11px] font-medium text-[#00E5FF] hover:border-[#00E5FF]"
              >
                <CheckCheck className="h-3 w-3" />
                Mark all read
              </button>
            )}
          </div>

          <div className="mt-2.5 max-h-80 space-y-2 overflow-y-auto pr-1">
            {items.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#A5AEC8]">
                No recent notifications.
              </p>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3 text-xs transition-colors ${
                    item.isRead
                      ? "border-[#232D4B]/70 bg-[#080A12]/70 opacity-75"
                      : "border-[#8B5CF6]/45 bg-[#111827]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-[#F8FAFC]">
                      {renderIcon(item.category)}
                      <span>{item.title}</span>
                    </div>
                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={() => void handleMarkOne(item.id)}
                        className="shrink-0 text-[10px] font-semibold text-[#00E5FF] hover:underline"
                      >
                        Read
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#A5AEC8]">
                    {item.message}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-[#A5AEC8]">
                    <span>{formatShortDate(item.createdAt)}</span>
                    {item.href && (
                      <Link
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 font-semibold text-[#FF3CAC] hover:underline"
                      >
                        Open <ExternalLink className="h-2.5 w-2.5" />
                      </Link>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
