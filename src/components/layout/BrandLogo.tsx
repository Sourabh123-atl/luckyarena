import Link from "next/link";
import { Crown } from "lucide-react";
import { cn } from "@/lib/utils";

export function BrandLogo({
  href = "/",
  compact = false,
  className,
}: {
  href?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex shrink-0 items-center gap-2.5 text-[#F5F5FF] transition-opacity hover:opacity-90",
        className
      )}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#22D3EE]/45 bg-gradient-to-br from-[#8B5CF6] via-[#6366F1] to-[#22D3EE] text-[#F8FAFC] shadow-[0_6px_20px_-4px_rgba(34,211,238,0.55)]">
        <Crown className="h-4.5 w-4.5" aria-hidden="true" />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-lg font-bold tracking-tight text-[#F8FAFC]">
            Lucky
            <span className="bg-gradient-to-r from-[#8B5CF6] via-[#22D3EE] to-[#EC4899] bg-clip-text text-transparent">
              Arena
            </span>
          </span>
          <span className="mt-0.5 hidden text-[9px] font-medium tracking-[0.2em] text-[#A5AEC8] uppercase 2xl:block">
            Giveaways · Esports
          </span>
        </span>
      )}
    </Link>
  );
}
