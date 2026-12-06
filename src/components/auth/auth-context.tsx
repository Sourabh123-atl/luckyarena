"use client";

import React from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { UserProfile } from "@/lib/types";

interface AuthContextValue {
  user: UserProfile | null;
  supabaseConfigured: boolean;
  loading: boolean;
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
  setUserState: (user: UserProfile | null) => void;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const supabase = React.useMemo(() => getSupabaseBrowserClient(), []);
  const supabaseConfigured = Boolean(supabase);

  const [user, setUser] = React.useState<UserProfile | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);

  const refreshUser = React.useCallback(async () => {
    if (!supabase) {
      try {
        const res = await fetch("/api/auth/me");
        const data = await res.json();
        if (data?.user) {
          setUser(data.user);
        } else {
          // Load primary workspace profile if not explicitly logged out
          const profRes = await fetch("/api/profile");
          const profData = await profRes.json();
          setUser(profData?.user || null);
        }
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
      return;
    }

    const { data } = await supabase.auth.getUser();
    if (data.user) {
      setUser({
        id: data.user.id,
        username:
          (data.user.user_metadata?.username as string) ||
          data.user.email?.split("@")[0] ||
          "player",
        displayName:
          (data.user.user_metadata?.full_name as string) ||
          data.user.email?.split("@")[0] ||
          "LuckyArena Member",
        email: data.user.email || "",
        role: (data.user.user_metadata?.role as UserProfile["role"]) || "user",
        isVerified: Boolean(data.user.email_confirmed_at),
        planTier: "free",
        createdAt: data.user.created_at,
      });
    } else {
      try {
        const res = await fetch("/api/auth/me");
        const me = await res.json();
        setUser(me?.user || null);
      } catch {
        setUser(null);
      }
    }
    setLoading(false);
  }, [supabase]);

  React.useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void refreshUser();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [refreshUser]);

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        supabaseConfigured,
        loading,
        refreshUser,
        signOut,
        setUserState: setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
