"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, ShieldCheck, UserPlus } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { useAuth } from "@/components/auth/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button, Card, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

export default function SignUpPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { supabaseConfigured, setUserState } = useAuth();
  const [username, setUsername] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [captchaPrompt, setCaptchaPrompt] = React.useState("");
  const [captchaToken, setCaptchaToken] = React.useState("");
  const [captchaAnswer, setCaptchaAnswer] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const loadCaptcha = React.useCallback(async () => {
    const res = await fetch("/api/security/captcha", { cache: "no-store" });
    const d = await res.json();
    if (d?.challenge) {
      setCaptchaPrompt(d.challenge.prompt);
      setCaptchaToken(d.challenge.challengeToken);
      setCaptchaAnswer("");
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadCaptcha();
    });
    return () => {
      active = false;
    };
  }, [loadCaptcha]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          displayName,
          email,
          password,
          captchaToken,
          captchaAnswer,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Registration failed",
          description: data.error || "Unable to create account.",
          type: "error",
        });
        await loadCaptcha();
        return;
      }

      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { username, full_name: displayName || username, role: "user" },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
          },
        });
      }

      setUserState(data.user);
      toast({
        title: "Account created",
        description:
          "Email verification required before joining verified giveaways.",
        type: "success",
      });
      router.push("/giveaways/campaigns");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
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
          Create Your Account
        </h1>
        <p className="mt-1 text-xs text-[#A5A4C4]">
          Join LuckyArena to host giveaways or compete in free-to-enter esports brackets.
        </p>

        <form onSubmit={handleSignUp} className="mt-6 space-y-4">
          <div>
            <label htmlFor="su-name" className="mb-1 block text-xs text-[#A5A4C4]">
              Display Name
            </label>
            <Input
              id="su-name"
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Aarav Patel"
              required
            />
          </div>
          <div>
            <label htmlFor="su-user" className="mb-1 block text-xs text-[#A5A4C4]">
              Username
            </label>
            <Input
              id="su-user"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="aarav_arena"
              required
            />
          </div>
          <div>
            <label htmlFor="su-email" className="mb-1 block text-xs text-[#A5A4C4]">
              Email Address
            </label>
            <Input
              id="su-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="su-pass" className="mb-1 block text-xs text-[#A5A4C4]">
              Password (minimum 8 characters)
            </label>
            <Input
              id="su-pass"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="su-captcha" className="flex items-center gap-1.5 text-xs text-[#A5A4C4]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#A78BFA]" />
                {captchaPrompt || "Anti-Bot Security Challenge"}
              </label>
              <button
                type="button"
                onClick={loadCaptcha}
                className="inline-flex items-center gap-1 text-[11px] text-[#A78BFA] hover:underline"
              >
                <RefreshCw className="h-3 w-3" /> Refresh
              </button>
            </div>
            <Input
              id="su-captcha"
              value={captchaAnswer}
              onChange={(e) => setCaptchaAnswer(e.target.value)}
              placeholder="Enter numeric answer"
              required
            />
          </div>
          <Button type="submit" disabled={loading || !captchaAnswer.trim()} className="w-full">
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            Create Account
          </Button>
        </form>

        {supabaseConfigured && (
          <Button
            type="button"
            variant="outline"
            onClick={handleGoogleSignUp}
            className="mt-3 w-full"
          >
            Continue with Google
          </Button>
        )}

        <p className="mt-6 text-center text-xs text-[#A5A4C4]">
          Already have an account?{" "}
          <Link href="/login" className="text-[#A78BFA] hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
