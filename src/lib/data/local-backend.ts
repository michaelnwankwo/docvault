import type { BundleRecord, DocRecord, NewDocInput, Profile, UsageEvent } from "@/lib/types";
import { coerceLevel } from "@/lib/types";
import { coerceProgramTrack } from "@/lib/programs";
import { idbClear, idbDelete, idbGet, idbGetAll, idbPutRecord, idbSet, STORE_BUNDLES, STORE_DOCS, STORE_IMAGES, STORE_KV } from "@/lib/idb";
import { LOCAL_USER_ID } from "@/lib/constants";
import { uid } from "@/lib/utils";
import type { VaultBackend } from "@/lib/data/vault-backend";

const KV_PROFILE = "profile";
const KV_EVENTS = "events";
const KV_PENDING = "pending";

export class LocalVaultBackend implements VaultBackend {
  readonly mode = "local" as const;

  async getProfile(): Promise<Profile | null> {
    const raw = await idbGet<Profile>(STORE_KV, KV_PROFILE);
    if (!raw) return null;
    // Normalize legacy records (e.g. profiles saved before `programTrack`
    // existed) so the UI never receives undefined/out-of-range fields.
    return {
      ...raw,
      fullName: raw.fullName ?? "",
      matricNo: raw.matricNo ?? "",
      university: raw.university ?? "",
      faculty: raw.faculty ?? "",
      department: raw.department ?? "",
      currentLevel: coerceLevel(raw.currentLevel, "100l"),
      programTrack: coerceProgramTrack(raw.programTrack),
      email: raw.email ?? "",
      pinHash: raw.pinHash ?? null,
    };
  }

  async upsertProfile(patch: Partial<Profile> & { userId: string }): Promise<Profile> {
    const existing = await this.getProfile();
    const merged: Profile = {
      userId: patch.userId,
      fullName: patch.fullName ?? existing?.fullName ?? "",
      matricNo: patch.matricNo ?? existing?.matricNo ?? "",
      university: patch.university ?? existing?.university ?? "",
      faculty: patch.faculty ?? existing?.faculty ?? "",
      department: patch.department ?? existing?.department ?? "",
      currentLevel: coerceLevel(patch.currentLevel ?? existing?.currentLevel, "100l"),
      programTrack: coerceProgramTrack(patch.programTrack ?? existing?.programTrack),
      email: patch.email ?? existing?.email ?? "",
      pinHash: patch.pinHash !== undefined ? patch.pinHash : (existing?.pinHash ?? null),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    await idbSet(STORE_KV, KV_PROFILE, merged);
    return merged;
  }

  async listDocuments(): Promise<DocRecord[]> {
    const docs = await idbGetAll<DocRecord>(STORE_DOCS);
    return docs
      .map((d) => ({ ...d, physicalLocation: d.physicalLocation ?? null }))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  async getDocument(id: string): Promise<DocRecord | null> {
    const raw = await idbGet<DocRecord>(STORE_DOCS, id);
    return raw ? { ...raw, physicalLocation: raw.physicalLocation ?? null } : null;
  }

  async addDocument(input: NewDocInput): Promise<DocRecord> {
    const id = uid("doc");
    const now = new Date().toISOString();
    const record: DocRecord = {
      id,
      userId: LOCAL_USER_ID,
      title: input.title,
      level: input.level,
      semester: input.semester,
      category: input.category,
      session: input.session,
      matricNo: input.matricNo,
      tags: input.tags,
      ocrText: input.ocrText,
      issuedOn: input.issuedOn,
      source: input.source,
      physicalLocation: input.physicalLocation ?? null,
      originalRef: `${id}:original`,
      cleanedRef: `${id}:cleaned`,
      sizeBytes: input.original.size + input.cleaned.size,
      verified: false,
      createdAt: now,
      updatedAt: now,
      ocrConfidence: input.ocrConfidence ?? null,
      metadataSource: input.metadataSource ?? "manual",
      needsReview: input.needsReview ?? true,
      amountRef: input.amountRef ?? null,
      contentHash: input.contentHash ?? null,
    };
    await idbSet(STORE_IMAGES, record.originalRef, input.original);
    await idbSet(STORE_IMAGES, record.cleanedRef, input.cleaned);
    await idbPutRecord(STORE_DOCS, record);
    return record;
  }

  async updateDocument(id: string, patch: Partial<DocRecord>): Promise<DocRecord> {
    const existing = await this.getDocument(id);
    if (!existing) throw new Error("Document not found");
    const merged: DocRecord = { ...existing, ...patch, id, updatedAt: new Date().toISOString() };
    await idbPutRecord(STORE_DOCS, merged);
    return merged;
  }

  async deleteDocument(id: string): Promise<void> {
    await idbDelete(STORE_DOCS, id);
    await idbDelete(STORE_IMAGES, `${id}:original`);
    await idbDelete(STORE_IMAGES, `${id}:cleaned`);
  }

  async listBundles(): Promise<BundleRecord[]> {
    const bundles = await idbGetAll<BundleRecord>(STORE_BUNDLES);
    return bundles.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  async saveBundle(bundle: BundleRecord): Promise<BundleRecord> {
    await idbPutRecord(STORE_BUNDLES, bundle);
    return bundle;
  }

  async deleteBundle(id: string): Promise<void> {
    await idbDelete(STORE_BUNDLES, id);
  }

  async getImage(ref: string): Promise<{ url: string; bytes: Blob }> {
    const blob = await idbGet<Blob>(STORE_IMAGES, ref);
    if (!blob) throw new Error(`Image not found: ${ref}`);
    return { url: URL.createObjectURL(blob), bytes: blob };
  }

  async logEvent(event: string, meta: Record<string, string | number | boolean | null> = {}): Promise<void> {
    const events = (await idbGet<UsageEvent[]>(STORE_KV, KV_EVENTS)) ?? [];
    events.unshift({
      id: uid("evt"),
      userId: LOCAL_USER_ID,
      event,
      meta,
      createdAt: new Date().toISOString(),
    });
    await idbSet(STORE_KV, KV_EVENTS, events.slice(0, 500));
  }

  async countPendingUploads(): Promise<number> {
    const pending = (await idbGet<string[]>(STORE_KV, KV_PENDING)) ?? [];
    return pending.length;
  }

  async flushPendingUploads(): Promise<number> {
    // Local mode persists everything immediately — nothing is pending.
    await idbSet(STORE_KV, KV_PENDING, []);
    return 0;
  }

  async exportAll() {
    const profile = await this.getProfile();
    const documents = await this.listDocuments();
    const bundles = await this.listBundles();
    const images: Record<string, string> = {};
    for (const doc of documents) {
      for (const ref of [doc.originalRef, doc.cleanedRef]) {
        const blob = await idbGet<Blob>(STORE_IMAGES, ref);
        if (blob) images[ref] = await blobToDataUrl(blob);
      }
    }
    return { profile, documents, bundles, images, exportedAt: new Date().toISOString() };
  }

  async hardReset(): Promise<void> {
    await idbClear(STORE_DOCS);
    await idbClear(STORE_IMAGES);
    await idbClear(STORE_BUNDLES);
    await idbSet(STORE_KV, KV_EVENTS, []);
  }
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${blob.type || "image/jpeg"};base64,${btoa(binary)}`;
}
