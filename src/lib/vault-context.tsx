"use client";

import * as React from "react";
import type { DocRecord, Level, NewDocInput, Profile, VaultStats } from "@/lib/types";
import { computeVaultStats, withTimeout } from "@/lib/utils";
import { programLevelsForProfile, visibleVaultLevels } from "@/lib/programs";
import { getBackend, type VaultBackend } from "@/lib/data/storage";

export interface VaultState {
  mode: "local" | "supabase";
  userId: string;
  profile: Profile | null;
  docs: DocRecord[];
  stats: VaultStats;
  /** Programme-scoped level selectors (general + 100L…N00L / postgrad). */
  levels: Level[];
  /** Levels shown when browsing the vault (programme scope + levels with docs). */
  visibleLevels: Level[];
  loading: boolean;
  pendingUploads: number;
  refresh: () => Promise<void>;
  addDocument: (input: NewDocInput) => Promise<DocRecord>;
  updateDocument: (id: string, patch: Partial<DocRecord>) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;
  saveProfile: (patch: Partial<Profile>) => Promise<void>;
  logEvent: (event: string, meta?: Record<string, string | number | boolean | null>) => Promise<void>;
  flushPending: () => Promise<void>;
}

const VaultContext = React.createContext<VaultState | null>(null);

const EMPTY_STATS = computeVaultStats([]);

export function VaultProvider({
  userId,
  children,
}: {
  userId: string;
  children: React.ReactNode;
}) {
  const [backend, setBackend] = React.useState<VaultBackend | null>(null);
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [docs, setDocs] = React.useState<DocRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [pendingUploads, setPendingUploads] = React.useState(0);

  const load = React.useCallback(
    async (b: VaultBackend) => {
      try {
        // Timeouts + finally: a hung or failing sync clears the loading gate
        // instead of leaving the app frozen on an endless spinner.
        const [profileData, docList, pending] = await Promise.all([
          withTimeout(b.getProfile(), 12000, "Profile sync"),
          withTimeout(b.listDocuments(), 12000, "Document sync"),
          b.countPendingUploads(),
        ]);
        setProfile(profileData);
        setDocs(docList);
        setPendingUploads(pending);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const b = await getBackend();
        if (!alive) return;
        setBackend(b);
        await load(b);
      } catch {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [load]);

  const refresh = React.useCallback(async () => {
    if (!backend) return;
    await load(backend);
  }, [backend, load]);

  const value = React.useMemo<VaultState>(() => {
    const levels = programLevelsForProfile(profile);
    const stats = computeVaultStats(docs, levels);
    const noop = async () => {
      throw new Error("Vault backend not ready");
    };
    return {
      mode: backend?.mode ?? "local",
      userId,
      profile,
      docs,
      stats,
      levels,
      visibleLevels: visibleVaultLevels(profile, docs),
      loading,
      pendingUploads,
      refresh,
      addDocument: async (input) => {
        const b = backend ?? (await getBackend());
        const doc = await b.addDocument(input);
        await b.logEvent("document_added", { level: doc.level, category: doc.category, source: doc.source });
        await load(b);
        return doc;
      },
      updateDocument: async (id, patch) => {
        const b = backend ?? (await getBackend());
        await b.updateDocument(id, patch);
        await load(b);
      },
      deleteDocument: async (id) => {
        const b = backend ?? (await getBackend());
        await b.deleteDocument(id);
        await b.logEvent("document_deleted", { document: id });
        await load(b);
      },
      saveProfile: async (patch) => {
        const b = backend ?? (await getBackend());
        const saved = await b.upsertProfile({ ...patch, userId });
        setProfile(saved);
      },
      logEvent: async (event, meta) => {
        const b = backend ?? (await getBackend());
        await b.logEvent(event, meta ?? {});
      },
      flushPending: async () => {
        const b = backend ?? (await getBackend());
        await b.flushPendingUploads();
        await load(b);
      },
    };
  }, [backend, docs, loading, pendingUploads, profile, refresh, userId, load]);

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault(): VaultState {
  const ctx = React.useContext(VaultContext);
  if (!ctx) throw new Error("useVault must be used inside <VaultProvider>");
  return ctx;
}

/** Non-hook helper for one-off operations outside the provider (e.g. login seeding). */
export async function withBackend<T>(fn: (b: VaultBackend) => Promise<T>): Promise<T> {
  const b = await getBackend();
  return fn(b);
}
