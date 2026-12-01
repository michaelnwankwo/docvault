import { clearLocalSession, clearPinUnlocked, getLocalSession } from "@/lib/pin";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { isForcedLocal, resetBackend } from "@/lib/data/storage";

export interface AppSession {
  userId: string;
  email: string;
  fullName: string;
  kind: "local" | "supabase";
}

/**
 * Session precedence:
 *   1. Explicit demo/local mode with a local session → local (stage demo
 *      must never be hijacked by a lingering Supabase session).
 *   2. Supabase configured + authenticated user      → supabase (live).
 *   3. Any other local session                       → local.
 */
export async function resolveSession(): Promise<AppSession | null> {
  const local = getLocalSession();
  if (isForcedLocal() && local) {
    return {
      userId: local.userId,
      email: local.email,
      fullName: local.fullName,
      kind: "local",
    };
  }
  if (isSupabaseConfigured()) {
    try {
      const sb = getSupabaseBrowserClient();
      const { data, error } = await sb.auth.getUser();
      if (!error && data.user) {
        const meta = (data.user.user_metadata ?? {}) as { full_name?: string };
        return {
          userId: data.user.id,
          email: data.user.email ?? "",
          fullName: meta.full_name ?? "",
          kind: "supabase",
        };
      }
    } catch {
      /* fall through to local */
    }
  }
  if (local) {
    return {
      userId: local.userId,
      email: local.email,
      fullName: local.fullName,
      kind: "local",
    };
  }
  return null;
}

export async function signOutAll(): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      await getSupabaseBrowserClient().auth.signOut();
    } catch {
      /* ignore */
    }
  }
  clearLocalSession();
  clearPinUnlocked();
  resetBackend();
}
