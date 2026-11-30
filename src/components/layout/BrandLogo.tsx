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
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#8B5CF6]/50 bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-[#F5F5FF] shadow-[0_6px_18px_-4px_rgba(99,102,241,0.7)]">
        <Crown className="h-4.5 w-4.5" aria-hidden="true" />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-lg font-bold tracking-tight text-[#F5F5FF]">
            Lucky<span className="text-[#A78BFA]">Arena</span>
          </span>
          <span className="mt-0.5 hidden text-[9px] font-medium tracking-[0.2em] text-[#A5A4C4] uppercase 2xl:block">
            Giveaways · Esports
          </span>
        </span>
      )}
    </Link>
  );
}
