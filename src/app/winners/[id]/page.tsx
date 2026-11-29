"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { WinnerCertificateCard } from "@/components/giveaways/WinnerCertificateCard";
import { Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import type { GiveawayDrawLog } from "@/lib/types";

function WinnerResultInner() {
  const params = useParams<{ id: string }>();
  const [draw, setDraw] = React.useState<GiveawayDrawLog | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!params?.id) return;
    fetch(`/api/giveaways/history?id=${encodeURIComponent(params.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setDraw(d?.draw || null))
      .finally(() => setLoading(false));
  }, [params?.id]);

  return (
    <div className="flex min-h-screen flex-col bg-[#101010] text-[#F5F0E8]">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6">
        <Link
          href="/giveaways/history"
          className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-[#929292] hover:text-[#D4AF72]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Winner History
        </Link>

        {loading ? (
          <Skeleton className="h-80 w-full" />
        ) : !draw ? (
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title="Winner Certificate Not Found"
            description="The requested giveaway result ID could not be located."
          />
        ) : (
          <div className="space-y-6">
            <WinnerCertificateCard draw={draw} triggerConfetti />
            <Card className="p-6">
              <h2 className="font-display text-lg font-semibold text-[#F5F0E8]">
                Cryptographic Audit Trail
              </h2>
              <dl className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
                <div className="rounded-lg border border-[#303030] bg-[#101010] p-3.5">
                  <dt className="text-[#929292]">Draw Identifier</dt>
                  <dd className="mt-1 font-mono text-[#F5F0E8]">{draw.id}</dd>
                </div>
                <div className="rounded-lg border border-[#303030] bg-[#101010] p-3.5">
                  <dt className="text-[#929292]">Data Ingestion Source</dt>
                  <dd className="mt-1 font-medium text-[#F5F0E8]">
                    {draw.dataSource}
                  </dd>
                </div>
                <div className="rounded-lg border border-[#303030] bg-[#101010] p-3.5 sm:col-span-2">
                  <dt className="text-[#929292]">
                    Pre-Draw Canonical Pool SHA-256 Hash
                  </dt>
                  <dd className="mt-1 break-all font-mono text-[#D4AF72]">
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
        <div className="min-h-screen bg-[#101010] p-8">
          <Skeleton className="h-80 w-full" />
        </div>
      }
    >
      <WinnerResultInner />
    </Suspense>
  );
}
