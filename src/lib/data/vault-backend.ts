import type { BundleRecord, DocRecord, NewDocInput, Profile } from "@/lib/types";

/**
 * Vault storage contract. Two implementations:
 *  - LocalVaultBackend  → IndexedDB (zero-config demo mode)
 *  - SupabaseVaultBackend → Postgres + private Storage (production)
 * The app never crashes when one fails: the factory falls back to local.
 */
export interface VaultBackend {
  readonly mode: "local" | "supabase";

  getProfile(): Promise<Profile | null>;
  upsertProfile(patch: Partial<Profile> & { userId: string }): Promise<Profile>;

  listDocuments(): Promise<DocRecord[]>;
  getDocument(id: string): Promise<DocRecord | null>;
  addDocument(input: NewDocInput): Promise<DocRecord>;
  updateDocument(id: string, patch: Partial<DocRecord>): Promise<DocRecord>;
  deleteDocument(id: string): Promise<void>;

  listBundles(): Promise<BundleRecord[]>;
  saveBundle(bundle: BundleRecord): Promise<BundleRecord>;
  deleteBundle(id: string): Promise<void>;

  /** Resolve a stored image reference to a renderable URL + raw bytes. */
  getImage(ref: string): Promise<{ url: string; bytes: Blob }>;

  logEvent(event: string, meta?: Record<string, string | number | boolean | null>): Promise<void>;
  countPendingUploads(): Promise<number>;
  flushPendingUploads(): Promise<number>;

  exportAll(): Promise<{
    profile: Profile | null;
    documents: DocRecord[];
    bundles: BundleRecord[];
    images: Record<string, string>;
    exportedAt: string;
  }>;
  hardReset(): Promise<void>;
}
