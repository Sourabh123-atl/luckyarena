"use client";

import React from "react";
import { Download, Share, Smartphone, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaContextValue {
  canPromptInstall: boolean;
  isIos: boolean;
  isStandalone: boolean;
  promptInstall: () => Promise<void>;
  showIosGuide: boolean;
  setShowIosGuide: (open: boolean) => void;
}

const PwaContext = React.createContext<PwaContextValue | null>(null);

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = React.useState(false);
  const [isStandalone, setIsStandalone] = React.useState(false);
  const [showIosGuide, setShowIosGuide] = React.useState(false);
  const [bannerDismissed, setBannerDismissed] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const ua = window.navigator.userAgent || "";
    const iosMatch = /iphone|ipad|ipod/i.test(ua);
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);

    queueMicrotask(() => {
      setIsIos(iosMatch);
      setIsStandalone(standalone);
      try {
        setBannerDismissed(
          sessionStorage.getItem("luckyarena-pwa-banner-dismissed") === "1"
        );
      } catch {
        // Ignore storage restrictions
      }
    });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => {
          // Graceful fallback in dev/unsupported contexts
        });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const promptInstall = React.useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
        setIsStandalone(true);
      }
      return;
    }
    setShowIosGuide(true);
  }, [deferredPrompt]);

  const dismissBanner = () => {
    setBannerDismissed(true);
    try {
      sessionStorage.setItem("luckyarena-pwa-banner-dismissed", "1");
    } catch {
      // Ignore storage restrictions
    }
  };

  return (
    <PwaContext.Provider
      value={{
        canPromptInstall: Boolean(deferredPrompt),
        isIos,
        isStandalone,
        promptInstall,
        showIosGuide,
        setShowIosGuide,
      }}
    >
      {children}

      {/* Floating Install App prompt for mobile browsers when installable */}
      {!isStandalone && !bannerDismissed && (Boolean(deferredPrompt) || isIos) && (
        <div className="fixed right-3 bottom-20 left-3 z-40 mx-auto max-w-md lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#8B5CF6]/55 bg-[#101426]/95 p-3 shadow-[0_16px_42px_-12px_rgba(34,211,238,0.4)] backdrop-blur-xl">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src="/icons/icon-192x192.png"
                alt="LuckyArena App Icon"
                className="h-10 w-10 shrink-0 rounded-xl border border-[#22D3EE]/50"
              />
              <div className="min-w-0">
                <p className="truncate font-display text-xs font-bold text-[#F8FAFC]">
                  Install LuckyArena App
                </p>
                <p className="truncate text-[11px] text-[#A5AEC8]">
                  {isIos
                    ? "Tap Share -> Add to Home Screen"
                    : "Fast fullscreen esports & picker app"}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => void promptInstall()}
                className="inline-flex h-8 items-center gap-1 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] px-3 text-xs font-semibold text-[#F8FAFC] hover:brightness-110"
              >
                <Download className="h-3.5 w-3.5" />
                Install
              </button>
              <button
                type="button"
                onClick={dismissBanner}
                aria-label="Dismiss install prompt"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#242C4A] bg-[#15182B] text-[#A5AEC8] hover:text-[#F8FAFC]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Install instructions dialog for browsers without native prompt / iOS Safari */}
      {showIosGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090B16]/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#8B5CF6]/50 bg-[#15182B] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#22D3EE]/40 bg-[#22D3EE]/10 text-[#22D3EE]">
                  <Smartphone className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2
                    id="pwa-install-guide-title"
                    className="font-display text-base font-bold text-[#F8FAFC]"
                  >
                    Install LuckyArena App
                  </h2>
                  <p className="text-[11px] text-[#A5AEC8]">
                    Works on Android, iPhone &amp; Desktop
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label="Close install instructions"
                className="rounded-lg border border-[#242C4A] bg-[#101426] p-1 text-[#A5AEC8] hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-xs text-[#A5AEC8]">
              {isIos ? (
                <>
                  <p className="rounded-xl border border-[#242C4A] bg-[#101426] p-3">
                    1. Tap the <Share className="mx-1 inline h-3.5 w-3.5 text-[#22D3EE]" />{" "}
                    <strong className="text-[#F8FAFC]">Share</strong> icon in Safari.
                  </p>
                  <p className="rounded-xl border border-[#242C4A] bg-[#101426] p-3">
                    2. Scroll down and tap{" "}
                    <strong className="text-[#F8FAFC]">Add to Home Screen</strong>.
                  </p>
                </>
              ) : (
                <>
                  <p className="rounded-xl border border-[#242C4A] bg-[#101426] p-3">
                    <strong className="text-[#F8FAFC]">Android / Chrome:</strong> Open browser menu (<code className="text-[#22D3EE]">⋮</code>) and tap{" "}
                    <strong className="text-[#F8FAFC]">Install App</strong> or{" "}
                    <strong className="text-[#F8FAFC]">Add to Home screen</strong>.
                  </p>
                  <p className="rounded-xl border border-[#242C4A] bg-[#101426] p-3">
                    <strong className="text-[#F8FAFC]">Desktop (Chrome/Edge):</strong> Click the install icon in the right side of the address bar.
                  </p>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="mt-5 h-10 w-full rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-xs font-semibold text-[#F8FAFC]"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </PwaContext.Provider>
  );
}

export function InstallAppButton({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const ctx = React.useContext(PwaContext);
  if (!ctx || ctx.isStandalone) return null;

  return (
    <button
      type="button"
      onClick={() => void ctx.promptInstall()}
      aria-label="Install LuckyArena App"
      title="Install LuckyArena App"
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#22D3EE]/45 bg-[#101426] px-2.5 text-xs font-semibold text-[#22D3EE] transition-colors hover:border-[#22D3EE] hover:bg-[#1D2340]",
        className
      )}
    >
      <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {!compact && <span className="hidden sm:inline">Install App</span>}
    </button>
  );
}
