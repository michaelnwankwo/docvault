import { isSupabaseConfigured } from "@/lib/supabase/client";
import { LocalVaultBackend } from "@/lib/data/local-backend";
import { SupabaseVaultBackend } from "@/lib/data/supabase-backend";
import type { VaultBackend } from "@/lib/data/vault-backend";

export type { VaultBackend } from "@/lib/data/vault-backend";

const FORCE_LOCAL_KEY = "docvault.forceLocal";

let cached: VaultBackend | null = null;

export function forceLocalMode(enabled: boolean): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(FORCE_LOCAL_KEY, enabled ? "1" : "0");
    cached = null;
  }
}

export function isForcedLocal(): boolean {
  return typeof window !== "undefined" && window.localStorage.getItem(FORCE_LOCAL_KEY) === "1";
}

/**
 * Resolves the storage backend:
 *   1. Explicit demo/local mode with a live local session → LocalVaultBackend
 *   2. Supabase configured + authenticated session        → SupabaseVaultBackend
 *   3. Anything else / any failure                        → LocalVaultBackend (never crashes)
 * A stale demo flag with no local session is cleared automatically so a
 * signed-in Supabase user always lands on the live vault by default.
 */
export async function getBackend(): Promise<VaultBackend> {
  if (cached) return cached;
  if (typeof window === "undefined") {
    throw new Error("Vault backend is client-only");
  }
  const demoMode = isForcedLocal();
  if (demoMode) {
    const { getLocalSession } = await import("@/lib/pin");
    if (getLocalSession()) {
      cached = new LocalVaultBackend();
      return cached;
    }
    // Stale flag — demo session is gone; fall through to live Supabase.
    forceLocalMode(false);
  }
  if (isSupabaseConfigured()) {
    try {
      const sbBackend = new SupabaseVaultBackend();
      await sbBackend.ping();
      cached = sbBackend;
      return cached;
    } catch {
      // Fall through to local — configured-but-unauthenticated is normal in demo mode.
    }
  }
  cached = new LocalVaultBackend();
  return cached;
}

export function resetBackend(): void {
  cached = null;
}
