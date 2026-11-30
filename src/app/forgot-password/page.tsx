"use client";

import React from "react";
import Link from "next/link";
import { KeyRound, Loader2 } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button, Card, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      toast({
        title: "Supabase not configured",
        description: "Add Supabase credentials in .env.local to send reset emails.",
        type: "info",
      });
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/profile`,
      });
      if (error) {
        toast({ title: "Reset failed", description: error.message, type: "error" });
        return;
      }
      toast({
        title: "Reset link sent",
        description: "Check your email to reset your password.",
        type: "success",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#100F26] px-4 py-12">
      <BrandLogo className="mb-8" />
      <Card className="w-full max-w-md p-8">
        <h1 className="font-display text-2xl font-semibold text-[#F5F5FF]">
          Reset Password
        </h1>
        <p className="mt-1 text-xs text-[#A5A4C4]">
          Enter the email linked to your LuckyArena account.
        </p>
        <form onSubmit={handleReset} className="mt-5 space-y-4">
          <div>
            <label htmlFor="fp-email" className="mb-1 block text-xs text-[#A5A4C4]">
              Email Address
            </label>
            <Input
              id="fp-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            Send Reset Link
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-[#A5A4C4]">
          <Link href="/login" className="text-[#A78BFA] hover:underline">
            Return to Sign In
          </Link>
        </p>
      </Card>
    </div>
  );
}
