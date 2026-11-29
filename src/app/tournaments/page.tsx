import React, { Suspense } from "react";
import { ExploreTournamentsClient } from "@/components/tournaments/ExploreTournamentsClient";
import { Skeleton } from "@/components/ui/primitives";

export default function ExploreTournamentsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#101010] p-8">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="mt-6 h-80 w-full" />
        </div>
      }
    >
      <ExploreTournamentsClient />
    </Suspense>
  );
}
