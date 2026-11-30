"use client";

import React, { Suspense } from "react";
import { useParams } from "next/navigation";
import { DedicatedGameArena } from "@/components/games/DedicatedGameArena";
import { Skeleton } from "@/components/ui/primitives";

function DynamicGameInner() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "other-games";
  return <DedicatedGameArena gameSlug={slug} />;
}

export default function DynamicGamePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#100F26] p-8">
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <DynamicGameInner />
    </Suspense>
  );
}
