import React from "react";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "gold" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export function Button({
  className,
  variant = "gold",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  const variants = {
    gold: "bg-[#D4AF72] text-[#101010] hover:bg-[#E5C68E] font-semibold shadow-sm",
    outline:
      "border border-[#303030] bg-[#191919] text-[#F5F0E8] hover:border-[#D4AF72]/60 hover:text-[#D4AF72]",
    ghost:
      "bg-transparent text-[#929292] hover:bg-[#191919] hover:text-[#F5F0E8]",
    danger:
      "border border-red-500/40 bg-red-950/30 text-red-300 hover:bg-red-900/40",
  };
  const sizes = {
    sm: "h-9 px-3.5 text-xs rounded-md",
    md: "h-10 px-5 text-sm rounded-md",
    lg: "h-12 px-7 text-sm rounded-md",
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
        "rounded-xl border border-[#303030] bg-[#191919]",
        hoverable &&
          "transition-all duration-200 hover:border-[#D4AF72]/45 hover:shadow-xl",
        className
      )}
      {...props}
    />
  );
}

export function Badge({
  className,
  variant = "gold",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: "gold" | "neutral" | "success" | "warning" | "danger";
}) {
  const variants = {
    gold: "border-[#D4AF72]/40 bg-[#D4AF72]/10 text-[#D4AF72]",
    neutral: "border-[#303030] bg-[#101010] text-[#929292]",
    success: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
    warning: "border-amber-500/35 bg-amber-500/10 text-amber-300",
    danger: "border-red-500/35 bg-red-500/10 text-red-300",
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
        "h-10 w-full rounded-md border border-[#303030] bg-[#101010] px-3.5 text-sm text-[#F5F0E8] placeholder:text-[#666666] transition-colors focus:border-[#D4AF72] focus:outline-none",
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
        "w-full rounded-md border border-[#303030] bg-[#101010] p-3.5 text-sm text-[#F5F0E8] placeholder:text-[#666666] transition-colors focus:border-[#D4AF72] focus:outline-none",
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
        "h-10 w-full rounded-md border border-[#303030] bg-[#101010] px-3 text-sm text-[#F5F0E8] transition-colors focus:border-[#D4AF72] focus:outline-none",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-[#242424]", className)}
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
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#303030] bg-[#151515] px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#303030] bg-[#191919] text-[#D4AF72]">
        {icon}
      </div>
      <h3 className="font-display text-lg font-semibold text-[#F5F0E8]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#929292]">{description}</p>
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
        "flex items-start gap-3 rounded-lg border px-4 py-3 text-xs leading-relaxed",
        isCompliance
          ? "border-[#D4AF72]/35 bg-[#D4AF72]/5 text-[#F5F0E8]"
          : "border-amber-500/30 bg-amber-950/20 text-amber-100"
      )}
    >
      {isCompliance ? (
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF72]" aria-hidden="true" />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
      )}
      <div>
        <p className="font-semibold tracking-wide text-[#F5F0E8]">{title}</p>
        <p className="mt-0.5 text-[#929292]">{message}</p>
      </div>
    </div>
  );
}
