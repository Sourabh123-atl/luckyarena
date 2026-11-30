"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, ShieldCheck, Sparkles, Trophy } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { WinnerCertificateCard } from "@/components/giveaways/WinnerCertificateCard";
import { Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import type { GiveawayDrawLog } from "@/lib/types";

function WinnerResultInner() {
  const params = useParams<{ id: string }>();
  const [draw, setDraw] = React.useState<GiveawayDrawLog | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [suspenseDone, setSuspenseDone] = React.useState(false);

  React.useEffect(() => {
    if (!params?.id) return;
    fetch(`/api/giveaways/history?id=${encodeURIComponent(params.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setDraw(d?.draw || null))
      .finally(() => setLoading(false));
  }, [params?.id]);

  React.useEffect(() => {
    if (loading || !draw) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => setSuspenseDone(true), reduced ? 0 : 950);
    return () => clearTimeout(timer);
  }, [loading, draw]);

  return (
    <div className="flex min-h-dvh flex-col bg-[#100F26] text-[#F5F5FF]">
      <Navbar />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12"
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/giveaways/history"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#A5A4C4] hover:text-[#F5F5FF]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Winner History
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#302D55] bg-[#171632] px-3 py-1 text-[11px] font-medium text-[#A78BFA]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Server-Selected Unbiased Result
          </span>
        </div>

        {loading ? (
          <Skeleton className="h-96 w-full" />
        ) : !draw ? (
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title="Winner Reveal Not Found"
            description="The requested giveaway result ID could not be located."
          />
        ) : !suspenseDone ? (
          <Card className="flex flex-col items-center justify-center border-[#6366F1]/50 bg-[#171632] px-6 py-20 text-center">
            <motion.div
              animate={{ scale: [1, 1.08, 1], rotate: [0, 3, -3, 0] }}
              transition={{ repeat: Infinity, duration: 0.9 }}
              className="flex h-20 w-20 items-center justify-center rounded-2xl border border-[#8B5CF6]/60 bg-gradient-to-br from-[#6366F1]/30 to-[#8B5CF6]/30 text-[#A78BFA]"
            >
              <Trophy className="h-10 w-10" aria-hidden="true" />
            </motion.div>
            <h1 className="font-display mt-5 text-2xl font-bold text-[#F5F5FF] sm:text-3xl">
              Revealing Verified Winner...
            </h1>
            <p className="mt-2 max-w-md text-xs text-[#A5A4C4]">
              Validating SHA-256 snapshot and loading official winner certificate.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-6"
              onClick={() => setSuspenseDone(true)}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Show Now
            </Button>
          </Card>
        ) : (
          <div className="space-y-6">
            <WinnerCertificateCard draw={draw} triggerConfetti />
            <Card className="p-6">
              <h2 className="font-display text-lg font-bold text-[#F5F5FF]">
                Cryptographic Audit Trail
              </h2>
              <dl className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
                <div className="rounded-xl border border-[#302D55] bg-[#171632] p-3.5">
                  <dt className="text-[#A5A4C4]">Draw Identifier</dt>
                  <dd className="mt-1 font-mono text-[#F5F5FF]">{draw.id}</dd>
                </div>
                <div className="rounded-xl border border-[#302D55] bg-[#171632] p-3.5">
                  <dt className="text-[#A5A4C4]">Data Ingestion Source</dt>
                  <dd className="mt-1 font-medium text-[#F5F5FF]">
                    {draw.dataSource}
                  </dd>
                </div>
                <div className="rounded-xl border border-[#302D55] bg-[#171632] p-3.5 sm:col-span-2">
                  <dt className="text-[#A5A4C4]">
                    Pre-Draw Canonical Pool SHA-256 Hash
                  </dt>
                  <dd className="mt-1 break-all font-mono text-[#A78BFA]">
                    {draw.snapshotSha256}
                  </dd>
                </div>
              </dl>
            </Card>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default function WinnerResultPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#100F26] p-8">
          <Skeleton className="h-80 w-full" />
        </div>
      }
    >
      <WinnerResultInner />
    </Suspense>
  );
}
