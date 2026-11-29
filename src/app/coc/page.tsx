import React, { Suspense } from "react";
import { CocHubClient } from "@/components/coc/CocHubClient";
import { Skeleton } from "@/components/ui/primitives";

export default function CocHubPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#101010] p-8">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="mt-6 h-96 w-full" />
        </div>
      }
    >
      <CocHubClient />
    </Suspense>
  );
}
