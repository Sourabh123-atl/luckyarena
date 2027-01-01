import React from "react";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "gold" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      "bg-gradient-to-r from-[#EC4899] via-[#D946EF] to-[#8B5CF6] text-[#FFFFFF] hover:brightness-110 active:scale-[0.99] font-ui font-bold tracking-wide shadow-[0_8px_24px_-6px_rgba(236,72,153,0.58)]",
    gold:
      "bg-[#FBBF24] text-[#090612] hover:bg-[#F59E0B] active:scale-[0.99] font-ui font-bold tracking-wide shadow-[0_8px_20px_-6px_rgba(251,191,36,0.45)]",
    secondary:
      "bg-[#22143D] text-[#F8F7FF] border border-[#3B2366] hover:border-[#EC4899]/70 hover:bg-[#2C1A4E] font-ui font-semibold",
    outline:
      "border border-[#36205C] bg-[#130A22] text-[#F8F7FF] hover:border-[#EC4899]/75 hover:bg-[#1E1136] font-ui font-semibold",
    ghost:
      "bg-transparent text-[#B4A7D6] hover:bg-[#22143D] hover:text-[#F8F7FF]",
    danger:
      "border border-[#EF4444]/40 bg-red-950/35 text-red-200 hover:bg-red-900/50",
  };
  const sizes = {
    sm: "min-h-9 px-3.5 py-1.5 text-xs rounded-lg",
    md: "min-h-10 px-5 py-2 text-sm rounded-xl",
    lg: "min-h-12 px-7 py-2.5 text-sm rounded-xl",
  };

  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

export function Card({
  className,
  hoverable = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { hoverable?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#321D57] bg-[#180E2B] shadow-[0_12px_30px_-16px_rgba(139,92,246,0.3)]",
        hoverable &&
          "transition-all duration-200 hover:-translate-y-0.5 hover:border-[#EC4899]/65 hover:bg-[#22143D] hover:shadow-[0_16px_36px_-12px_rgba(236,72,153,0.35)]",
        className
      )}
      {...props}
    />
  );
}

export function Badge({
  className,
  variant = "primary",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: "primary" | "gold" | "neutral" | "success" | "warning" | "danger" | "violet";
}) {
  const variants = {
    primary: "border-[#EC4899]/45 bg-[#EC4899]/15 text-[#F472B6]",
    gold: "border-[#FBBF24]/50 bg-[#FBBF24]/15 text-[#FDE68A]",
    violet: "border-[#A78BFA]/45 bg-[#8B5CF6]/20 text-[#F8F7FF]",
    neutral: "border-[#302D55] bg-[#171632] text-[#A5A4C4]",
    success: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
    warning: "border-amber-500/35 bg-amber-500/15 text-amber-200",
    danger: "border-red-500/35 bg-red-500/15 text-red-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-10 w-full min-w-0 rounded-xl border border-[#302D55] bg-[#100F26] px-3.5 text-sm text-[#F5F5FF] placeholder:text-[#A5A4C4]/50 transition-colors focus:border-[#6366F1] focus:outline-none",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full min-w-0 rounded-xl border border-[#302D55] bg-[#100F26] p-3.5 text-sm text-[#F5F5FF] placeholder:text-[#A5A4C4]/50 transition-colors focus:border-[#6366F1] focus:outline-none",
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-10 w-full min-w-0 rounded-xl border border-[#302D55] bg-[#100F26] px-3 text-sm text-[#F5F5FF] transition-colors focus:border-[#6366F1] focus:outline-none",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function ToggleSwitch({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#302D55] bg-[#100F26] px-3.5 py-2.5">
      <label htmlFor={id} className="cursor-pointer select-none">
        <span className="block text-xs font-medium text-[#F5F5FF]">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[11px] text-[#A5A4C4]">
            {description}
          </span>
        )}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200",
          checked
            ? "border-[#EC4899]/60 bg-gradient-to-r from-[#8B5CF6] to-[#EC4899]"
            : "border-[#28283E] bg-[#161624]"
        )}
      >
        <span
          className={cn(
            "pointer-events-none inline-block h-3.5 w-3.5 rounded-full bg-[#F5F5FF] transition-transform duration-200",
            checked ? "translate-x-4.5" : "translate-x-0.5"
          )}
        />
      </button>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-xl bg-[#26234A]", className)}
      aria-hidden="true"
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#302D55] bg-[#171632] px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#302D55] bg-[#1D1B3B] text-[#A78BFA]">
        {icon}
      </div>
      <h3 className="font-display text-lg font-semibold text-[#F5F5FF]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#A5A4C4]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ConfigNoticeBanner({
  title,
  message,
  tone = "warning",
}: {
  title: string;
  message: string;
  tone?: "warning" | "compliance";
}) {
  const isCompliance = tone === "compliance";
  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-3 rounded-xl border px-4 py-3 text-xs leading-relaxed",
        isCompliance
          ? "border-[#6366F1]/40 bg-[#171632] text-[#F5F5FF]"
          : "border-amber-500/35 bg-amber-950/25 text-amber-100"
      )}
    >
      {isCompliance ? (
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#A78BFA]" aria-hidden="true" />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
      )}
      <div className="min-w-0">
        <p className="font-semibold tracking-wide text-[#F5F5FF]">{title}</p>
        <p className="mt-0.5 text-[#A5A4C4]">{message}</p>
      </div>
    </div>
  );
}
