"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { useAuth } from "@/components/auth/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button, Card, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

export default function SignUpPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { setUserState } = useAuth();
  const [username, setUsername] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { username, full_name: displayName || username, role: "user" },
            emailRedirectTo: `${window.location.origin}/dashboard`,
          },
        });
        if (error) {
          toast({ title: "Sign up error", description: error.message, type: "error" });
          return;
        }
        toast({
          title: "Verification email sent",
          description: "Check your inbox to confirm your LuckyArena account.",
          type: "success",
        });
        return;
      }

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, displayName, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Registration failed",
          description: data.error || "Unable to create account.",
          type: "error",
        });
        return;
      }
      setUserState(data.user);
      toast({
        title: "Account created",
        description: `Welcome to LuckyArena, @${data.user.username}.`,
        type: "success",
      });
      router.push("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#101010] px-4 py-12">
      <BrandLogo className="mb-8" />
      <Card className="w-full max-w-md p-8">
        <h1 className="font-display text-2xl font-semibold text-[#F5F0E8]">
          Create Your Account
        </h1>
        <p className="mt-1 text-xs text-[#929292]">
          Join LuckyArena to host giveaways or compete in free-to-enter esports brackets.
        </p>

        <form onSubmit={handleSignUp} className="mt-6 space-y-4">
          <div>
            <label htmlFor="su-name" className="mb-1 block text-xs text-[#929292]">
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
            <label htmlFor="su-user" className="mb-1 block text-xs text-[#929292]">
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
            <label htmlFor="su-email" className="mb-1 block text-xs text-[#929292]">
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
            <label htmlFor="su-pass" className="mb-1 block text-xs text-[#929292]">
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
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            Create Account
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#929292]">
          Already have an account?{" "}
          <Link href="/login" className="text-[#D4AF72] hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
