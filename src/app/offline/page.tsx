"use client";

import Link from "next/link";
import { RefreshCw, WifiOff, Home } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Button, Card } from "@/components/ui/primitives";

export default function OfflineFallbackPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#090B16] px-4 py-12 text-[#F8FAFC]">
      <BrandLogo className="mb-8" />
      <Card className="w-full max-w-md border-[#242C4A] bg-[#15182B] p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#22D3EE]/40 bg-[#22D3EE]/10 text-[#22D3EE]">
          <WifiOff className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="font-display mt-5 text-2xl font-bold text-[#F8FAFC]">
          You&apos;re Offline
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[#A5AEC8]">
          LuckyArena needs an active internet connection to fetch live YouTube &amp;
          Instagram comments or sync tournaments. Reconnect and tap Retry.
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Button
            className="flex-1"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="h-4 w-4" />
            Retry Connection
          </Button>
          <Link
            href="/"
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-[#242C4A] bg-[#101426] px-4 text-sm font-medium text-[#F8FAFC] hover:border-[#8B5CF6]"
          >
            <Home className="h-4 w-4 text-[#22D3EE]" />
            Home
          </Link>
        </div>
      </Card>
    </div>
  );
}
