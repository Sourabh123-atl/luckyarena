"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";

type ThemeChoice = "dark" | "light";

function applyThemeToDocument(theme: ThemeChoice) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.classList.remove("dark", "light");
  root.classList.add(theme);
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", theme);
  }
}

function readClientTheme(): ThemeChoice {
  if (typeof document === "undefined") return "dark";
  try {
    const saved = localStorage.getItem("luckyarena-theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore restricted storage
  }
  return document.documentElement.getAttribute("data-theme") === "light"
    ? "light"
    : "dark";
}

function subscribeTheme(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === "luckyarena-theme") {
      applyThemeToDocument(e.newValue === "light" ? "light" : "dark");
      callback();
    }
  };
  const onCustom = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener("luckyarena-theme-change", onCustom);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("luckyarena-theme-change", onCustom);
  };
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const theme = React.useSyncExternalStore<ThemeChoice>(
    subscribeTheme,
    readClientTheme,
    () => "dark"
  );

  const toggle = () => {
    const next: ThemeChoice = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("luckyarena-theme", next);
    } catch {
      // Ignore restricted storage
    }
    applyThemeToDocument(next);
    window.dispatchEvent(new Event("luckyarena-theme-change"));
  };

  const label = theme === "dark" ? "Light mode" : "Dark mode";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#302D55] bg-[#171632] px-2.5 text-xs font-medium text-[#F5F5FF] transition-colors hover:border-[#6366F1] hover:bg-[#26234A]"
    >
      {theme === "light" ? (
        <Moon className="h-3.5 w-3.5 text-[#6366F1]" aria-hidden="true" />
      ) : (
        <Sun className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
      )}
      {!compact && <span className="hidden sm:inline">{label}</span>}
    </button>
  );
}
