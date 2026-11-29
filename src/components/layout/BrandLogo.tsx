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
        "inline-flex items-center gap-2.5 text-[#F5F0E8] transition-opacity hover:opacity-90",
        className
      )}
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4AF72]/50 bg-[#191919] text-[#D4AF72] shadow-inner">
        <Crown className="h-4.5 w-4.5" aria-hidden="true" />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-lg font-semibold tracking-wide text-[#F5F0E8]">
            Lucky<span className="text-[#D4AF72]">Arena</span>
          </span>
          <span className="mt-0.5 text-[9px] font-medium tracking-[0.22em] text-[#929292] uppercase">
            Giveaways · Esports
          </span>
        </span>
      )}
    </Link>
  );
}
