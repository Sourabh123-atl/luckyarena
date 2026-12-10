import type { User } from "@supabase/supabase-js";
import { getSupabaseServerClient } from "./server";
import { writeStore } from "../store";
import type {
  ParticipantVerification,
  PlatformStore,
  UserProfile,
} from "../types";

function buildUniqueUsername(store: PlatformStore, rawBase: string): string {
  const cleaned =
    rawBase
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 20) || "player";

  if (!store.users.some((u) => u.username === cleaned)) {
    return cleaned;
  }

  let idx = 1;
  while (store.users.some((u) => u.username === `${cleaned}_${idx}`)) {
    idx += 1;
  }
  return `${cleaned}_${idx}`;
}

export function syncSupabaseUserToStore(
  store: PlatformStore,
  sbUser: User
): { user: UserProfile; changed: boolean } {
  const email = (sbUser.email || "").trim().toLowerCase();
  const meta = (sbUser.user_metadata || {}) as Record<string, unknown>;
  const existing =
    store.users.find((u) => u.id === sbUser.id) ||
    (email ? store.users.find((u) => u.email.toLowerCase() === email) : undefined);

  const emailConfirmed = Boolean(sbUser.email_confirmed_at);
  const nowIso = new Date().toISOString();
  let changed = false;

  if (existing) {
    if (!existing.isVerified && emailConfirmed) {
      existing.isVerified = true;
      changed = true;
    }
    if (!store.participantVerifications) store.participantVerifications = [];
    const ver = store.participantVerifications.find(
      (v) => v.userId === existing.id
    );
    if (!ver) {
      store.participantVerifications.push({
        userId: existing.id,
        level: emailConfirmed ? "basic" : "none",
        emailVerified: emailConfirmed,
        emailVerifiedAt: emailConfirmed ? nowIso : undefined,
        phoneVerified: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      changed = true;
    } else if (emailConfirmed && !ver.emailVerified) {
      ver.emailVerified = true;
      ver.emailVerifiedAt = nowIso;
      if (ver.level === "none") ver.level = "basic";
      ver.updatedAt = nowIso;
      changed = true;
    }
    return { user: existing, changed };
  }

  const baseName =
    (typeof meta.username === "string" && meta.username) ||
    (email ? email.split("@")[0] : "") ||
    (typeof meta.full_name === "string" && meta.full_name) ||
    `player_${sbUser.id.slice(0, 6)}`;

  const username = buildUniqueUsername(store, baseName);
  const displayName =
    (typeof meta.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta.name === "string" && meta.name.trim()) ||
    username;

  const role =
    meta.role === "admin" || meta.role === "organizer" ? meta.role : "user";

  const createdUser: UserProfile = {
    id: sbUser.id,
    username,
    displayName,
    email,
    avatarUrl:
      typeof meta.avatar_url === "string" ? meta.avatar_url : undefined,
    bio: "LuckyArena Player & Creator",
    role,
    isVerified: emailConfirmed,
    planTier: "free",
    createdAt: sbUser.created_at || nowIso,
  };

  store.users.push(createdUser);
  if (!store.participantVerifications) store.participantVerifications = [];
  const newVer: ParticipantVerification = {
    userId: createdUser.id,
    level: emailConfirmed ? "basic" : "none",
    emailVerified: emailConfirmed,
    emailVerifiedAt: emailConfirmed ? nowIso : undefined,
    phoneVerified: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.participantVerifications.push(newVer);

  return { user: createdUser, changed: true };
}

export async function resolveAuthenticatedUser(
  store: PlatformStore,
  sessionUserId: string
): Promise<UserProfile | null> {
  const direct = store.users.find((u) => u.id === sessionUserId);
  if (direct) return direct;

  try {
    const supabase = await getSupabaseServerClient();
    if (!supabase) return null;
    const { data } = await supabase.auth.getUser();
    if (!data.user || data.user.id !== sessionUserId) return null;

    const { user, changed } = syncSupabaseUserToStore(store, data.user);
    if (changed) {
      await writeStore(store);
    }
    return user;
  } catch {
    return null;
  }
}
