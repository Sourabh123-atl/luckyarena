"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { useAuth } from "@/components/auth/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button, Card, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { supabaseConfigured, setUserState, refreshUser } = useAuth();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authErr = params.get("auth_error");
    if (authErr) {
      toast({
        title: "Sign in interrupted",
        description: authErr,
        type: "error",
      });
    }
  }, [toast]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // First attempt server-side session login (tracks device session & rate limits)
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (res.ok && data?.user) {
        setUserState(data.user);
        toast({
          title: `Signed in as ${data.user.displayName}`,
          description: data.sharedSessionNotice,
          type: "success",
        });
        router.push("/dashboard");
        return;
      }

      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (!error) {
          await refreshUser();
          toast({ title: "Welcome back to LuckyArena", type: "success" });
          router.push("/dashboard");
          return;
        }
      }

      toast({
        title: "Sign in failed",
        description: data?.error || "Invalid credentials.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      toast({
        title: "Google OAuth requires Supabase",
        description: "Add Supabase credentials in .env.local, or sign in with email & password above.",
        type: "info",
      });
      return;
    }
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=/dashboard` },
    });
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#100F26] px-4 py-12">
      <BrandLogo className="mb-8" />
      <Card className="w-full max-w-md p-8">
        <h1 className="font-display text-2xl font-semibold text-[#F5F5FF]">
          Sign In to LuckyArena
        </h1>
        <p className="mt-1 text-xs text-[#A5A4C4]">
          Access your giveaways, Clash of Clans rosters, and tournament controls.
        </p>

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-xs text-[#A5A4C4]">
              Email Address
            </label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="organizer@luckyarena.gg"
              required
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="login-pass" className="text-xs text-[#A5A4C4]">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs text-[#A78BFA] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="login-pass"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              required
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            Sign In
          </Button>
        </form>

        {supabaseConfigured && (
          <Button
            variant="outline"
            onClick={handleGoogleLogin}
            className="mt-3 w-full"
          >
            Continue with Google
          </Button>
        )}

        <p className="mt-6 text-center text-xs text-[#A5A4C4]">
          New to LuckyArena?{" "}
          <Link href="/signup" className="text-[#A78BFA] hover:underline">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}
