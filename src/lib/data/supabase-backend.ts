import type { BundleRecord, DocRecord, NewDocInput, Profile } from "@/lib/types";
import { coerceLevel } from "@/lib/types";
import { coerceProgramTrack } from "@/lib/programs";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { idbGet, idbSet, STORE_IMAGES, STORE_KV } from "@/lib/idb";
import { uid } from "@/lib/utils";
import type { VaultBackend } from "@/lib/data/vault-backend";

const KV_PENDING = "pending";

interface PendingUpload {
  docId: string;
  kind: "original" | "cleaned";
  path: string;
  title: string;
}

type Row = Record<string, unknown>;

/**
 * Sends a documents write, degrading gracefully when the remote DB predates
 * `physical_location` (before migration-2026-12-03): the write is retried once
 * without the column so a document save NEVER fails over a hardcopy note.
 */
async function sendDocWrite(
  sb: ReturnType<typeof getSupabaseBrowserClient>,
  run: (payload: Row) => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>,
  payload: Row
): Promise<Row> {
  const first = await run(payload);
  if (!first.error) return first.data as Row;
  const missingPhysical =
    first.error.code === "PGRST204" ||
    first.error.code === "42703" ||
    /physical_location/i.test(first.error.message);
  if (missingPhysical && "physical_location" in payload) {
    const stripped: Row = { ...payload };
    delete stripped.physical_location;
    const second = await run(stripped);
    if (!second.error) return second.data as Row;
    throw new Error(second.error.message);
  }
  throw new Error(first.error.message);
}

function rowToDoc(row: Row): DocRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title ?? ""),
    level: row.level as DocRecord["level"],
    semester: row.semester as DocRecord["semester"],
    category: row.category as DocRecord["category"],
    session: (row.session as string | null) ?? null,
    matricNo: (row.matric_no as string | null) ?? null,
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
    ocrText: String(row.ocr_text ?? ""),
    issuedOn: (row.issued_on as string | null) ?? null,
    source: row.source as DocRecord["source"],
    originalRef: String(row.original_path ?? ""),
    cleanedRef: String(row.cleaned_path ?? ""),
    sizeBytes: Number(row.size_bytes ?? 0),
    verified: Boolean(row.verified),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
    ocrConfidence:
      row.ocr_confidence === null || row.ocr_confidence === undefined
        ? null
        : Number(row.ocr_confidence),
    metadataSource: (row.metadata_source as DocRecord["metadataSource"]) ?? "manual",
    needsReview: Boolean(row.needs_review),
    amountRef: (row.amount_ref as string | null) ?? null,
    contentHash: (row.content_hash as string | null) ?? null,
    physicalLocation: (row.physical_location as string | null) ?? null,
  };
}

function rowToProfile(row: Row): Profile {
  return {
    userId: String(row.user_id),
    fullName: String(row.full_name ?? ""),
    matricNo: String(row.matric_no ?? ""),
    university: String(row.university ?? ""),
    faculty: String(row.faculty ?? ""),
    department: String(row.department ?? ""),
    // Coerced, not just defaulted — stale/hand-edited rows can hold values
    // outside the maps and must never crash the UI.
    currentLevel: coerceLevel(row.current_level, "100l"),
    programTrack: coerceProgramTrack(row.program_track),
    email: String(row.email ?? ""),
    pinHash: null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export class SupabaseVaultBackend implements VaultBackend {
  readonly mode = "supabase" as const;
  private userId: string | null = null;
  private signedUrlCache = new Map<string, string>();

  /** Verifies connectivity + an authenticated session. Throws → caller falls back to local. */
  async ping(): Promise<void> {
    const sb = getSupabaseBrowserClient();
    const { data, error } = await sb.auth.getUser();
    if (error || !data.user) throw new Error("No Supabase session");
    this.userId = data.user.id;
  }

  private requireUser(): string {
    if (!this.userId) throw new Error("Supabase session missing");
    return this.userId;
  }

  async getProfile(): Promise<Profile | null> {
    const sb = getSupabaseBrowserClient();
    const userId = this.requireUser();
    const { data, error } = await sb.from("profiles").select("*").eq("user_id", userId).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? rowToProfile(data) : null;
  }

  async upsertProfile(patch: Partial<Profile> & { userId: string }): Promise<Profile> {
    const sb = getSupabaseBrowserClient();
    // Merge with the existing row — a partial patch (e.g. pinHash only) must
    // never blank other fields.
    const existing = await this.getProfile();
    const payload = {
      user_id: patch.userId,
      full_name: patch.fullName ?? existing?.fullName ?? "",
      matric_no: patch.matricNo ?? existing?.matricNo ?? "",
      university: patch.university ?? existing?.university ?? "",
      faculty: patch.faculty ?? existing?.faculty ?? "",
      department: patch.department ?? existing?.department ?? "",
      current_level: patch.currentLevel ?? existing?.currentLevel ?? "100l",
      program_track: patch.programTrack ?? existing?.programTrack ?? "auto",
      email: patch.email ?? existing?.email ?? "",
    };
    const { data, error } = await sb.from("profiles").upsert(payload).select().single();
    if (error) throw new Error(error.message);
    return rowToProfile(data);
  }

  async listDocuments(): Promise<DocRecord[]> {
    const sb = getSupabaseBrowserClient();
    const userId = this.requireUser();
    const { data, error } = await sb
      .from("documents")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map(rowToDoc);
  }

  async getDocument(id: string): Promise<DocRecord | null> {
    const sb = getSupabaseBrowserClient();
    const { data, error } = await sb.from("documents").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? rowToDoc(data) : null;
  }

  private async uploadImage(
    docId: string,
    kind: "original" | "cleaned",
    blob: Blob
  ): Promise<string> {
    const sb = getSupabaseBrowserClient();
    const userId = this.requireUser();
    const bucket = kind === "original" ? "originals" : "cleaned";
    const path = `${userId}/${docId}/${kind}.jpg`;
    const { error } = await sb.storage.from(bucket).upload(path, blob, {
      contentType: "image/jpeg",
      upsert: true,
    });
    if (error) throw new Error(error.message);
    return `sb:${bucket}:${path}`;
  }

  async addDocument(input: NewDocInput): Promise<DocRecord> {
    const sb = getSupabaseBrowserClient();
    const userId = this.requireUser();
    const id = uid("doc");
    const now = new Date().toISOString();

    let originalRef = `${id}:original`;
    let cleanedRef = `${id}:cleaned`;
    const pending: PendingUpload[] = [];

    try {
      originalRef = await this.uploadImage(id, "original", input.original);
    } catch {
      await idbSet(STORE_IMAGES, originalRef, input.original);
      pending.push({ docId: id, kind: "original", path: `originals/${userId}/${id}/original.jpg`, title: input.title });
    }
    try {
      cleanedRef = await this.uploadImage(id, "cleaned", input.cleaned);
    } catch {
      await idbSet(STORE_IMAGES, cleanedRef, input.cleaned);
      pending.push({ docId: id, kind: "cleaned", path: `cleaned/${userId}/${id}/cleaned.jpg`, title: input.title });
    }

    const payload = {
      id,
      user_id: userId,
      title: input.title,
      level: input.level,
      semester: input.semester,
      category: input.category,
      session: input.session,
      matric_no: input.matricNo,
      tags: input.tags,
      ocr_text: input.ocrText,
      issued_on: input.issuedOn,
      source: input.source,
      original_path: originalRef,
      cleaned_path: cleanedRef,
      size_bytes: input.original.size + input.cleaned.size,
      verified: false,
      ocr_confidence: input.ocrConfidence ?? null,
      metadata_source: input.metadataSource ?? "manual",
      needs_review: input.needsReview ?? true,
      amount_ref: input.amountRef ?? null,
      content_hash: input.contentHash ?? null,
      physical_location: input.physicalLocation ?? null,
    };
    let data: Row;
    try {
      data = await sendDocWrite(sb, (p) => sb.from("documents").insert(p).select().single(), payload);
    } catch (err) {
      // Roll back any uploaded blobs best-effort, keep the record in local storage so nothing is lost.
      await idbSet(STORE_IMAGES, originalRef, input.original);
      await idbSet(STORE_IMAGES, cleanedRef, input.cleaned);
      throw err;
    }

    if (pending.length > 0) {
      const queue = (await idbGet<PendingUpload[]>(STORE_KV, KV_PENDING)) ?? [];
      await idbSet(STORE_KV, KV_PENDING, [...queue, ...pending]);
    }
    return rowToDoc(data);
  }

  async updateDocument(id: string, patch: Partial<DocRecord>): Promise<DocRecord> {
    const sb = getSupabaseBrowserClient();
    const payload: Row = {};
    if (patch.title !== undefined) payload.title = patch.title;
    if (patch.level !== undefined) payload.level = patch.level;
    if (patch.semester !== undefined) payload.semester = patch.semester;
    if (patch.category !== undefined) payload.category = patch.category;
    if (patch.session !== undefined) payload.session = patch.session;
    if (patch.matricNo !== undefined) payload.matric_no = patch.matricNo;
    if (patch.tags !== undefined) payload.tags = patch.tags;
    if (patch.ocrText !== undefined) payload.ocr_text = patch.ocrText;
    if (patch.issuedOn !== undefined) payload.issued_on = patch.issuedOn;
    if (patch.verified !== undefined) payload.verified = patch.verified;
    // Image reference remapping (used by flushPendingUploads) — must persist
    // or pending uploads orphan and the retry badge never clears.
    if (patch.originalRef !== undefined) payload.original_path = patch.originalRef;
    if (patch.cleanedRef !== undefined) payload.cleaned_path = patch.cleanedRef;
    // Classification lifecycle fields.
    if (patch.ocrConfidence !== undefined) payload.ocr_confidence = patch.ocrConfidence;
    if (patch.metadataSource !== undefined) payload.metadata_source = patch.metadataSource;
    if (patch.needsReview !== undefined) payload.needs_review = patch.needsReview;
    if (patch.amountRef !== undefined) payload.amount_ref = patch.amountRef;
    if (patch.contentHash !== undefined) payload.content_hash = patch.contentHash;
    if (patch.physicalLocation !== undefined) payload.physical_location = patch.physicalLocation;
    const data = await sendDocWrite(
      sb,
      (p) => sb.from("documents").update(p).eq("id", id).select().single(),
      payload
    );
    return rowToDoc(data);
  }

  async deleteDocument(id: string): Promise<void> {
    const sb = getSupabaseBrowserClient();
    const doc = await this.getDocument(id);
    const { error } = await sb.from("documents").delete().eq("id", id);
    if (error) throw new Error(error.message);
    if (doc) {
      for (const ref of [doc.originalRef, doc.cleanedRef]) {
        if (ref.startsWith("sb:")) {
          const [, bucket, ...rest] = ref.split(":");
          await sb.storage.from(bucket).remove([rest.join(":")]);
        } else {
          await idbSet(STORE_IMAGES, ref, null);
        }
      }
    }
  }

  async listBundles(): Promise<BundleRecord[]> {
    const sb = getSupabaseBrowserClient();
    const userId = this.requireUser();
    const { data, error } = await sb
      .from("bundles")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row: Row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      name: String(row.name ?? ""),
      items: Array.isArray(row.items) ? (row.items as BundleRecord["items"]) : [],
      createdAt: String(row.created_at ?? ""),
      pdfRef: (row.pdf_path as string | null) ?? null,
    }));
  }

  async saveBundle(bundle: BundleRecord): Promise<BundleRecord> {
    const sb = getSupabaseBrowserClient();
    const userId = this.requireUser();
    const payload = {
      id: bundle.id,
      user_id: userId,
      name: bundle.name,
      items: bundle.items,
      pdf_path: bundle.pdfRef,
    };
    const { data, error } = await sb.from("bundles").upsert(payload).select().single();
    if (error) throw new Error(error.message);
    return {
      ...bundle,
      id: String(data.id),
      createdAt: String(data.created_at ?? bundle.createdAt),
    };
  }

  async deleteBundle(id: string): Promise<void> {
    const sb = getSupabaseBrowserClient();
    const { error } = await sb.from("bundles").delete().eq("id", id);
    if (error) throw new Error(error.message);
  }

  async getImage(ref: string): Promise<{ url: string; bytes: Blob }> {
    if (!ref.startsWith("sb:")) {
      const blob = await idbGet<Blob>(STORE_IMAGES, ref);
      if (!blob) throw new Error(`Image not found: ${ref}`);
      return { url: URL.createObjectURL(blob), bytes: blob };
    }
    const [, bucket, ...rest] = ref.split(":");
    const path = rest.join(":");
    const cached = this.signedUrlCache.get(ref);
    if (cached) {
      const res = await fetch(cached);
      if (res.ok) {
        const bytes = await res.blob();
        return { url: cached, bytes };
      }
      this.signedUrlCache.delete(ref);
    }
    const sb = getSupabaseBrowserClient();
    const { data, error } = await sb.storage.from(bucket).createSignedUrl(path, 3600);
    if (error || !data?.signedUrl) throw new Error(error?.message ?? "Signed URL failed");
    this.signedUrlCache.set(ref, data.signedUrl);
    const res = await fetch(data.signedUrl);
    if (!res.ok) throw new Error(`Image fetch failed (${res.status})`);
    return { url: data.signedUrl, bytes: await res.blob() };
  }

  async logEvent(event: string, meta: Record<string, string | number | boolean | null> = {}): Promise<void> {
    const sb = getSupabaseBrowserClient();
    const userId = this.requireUser();
    // Usage events must never break the UI — swallow failures.
    try {
      await sb.from("usage_events").insert({ user_id: userId, event, meta });
    } catch {
      /* intentionally ignored */
    }
  }

  async countPendingUploads(): Promise<number> {
    const queue = (await idbGet<PendingUpload[]>(STORE_KV, KV_PENDING)) ?? [];
    return queue.length;
  }

  async flushPendingUploads(): Promise<number> {
    const sb = getSupabaseBrowserClient();
    const queue = (await idbGet<PendingUpload[]>(STORE_KV, KV_PENDING)) ?? [];
    const remaining: PendingUpload[] = [];
    let flushed = 0;
    for (const item of queue) {
      const localRef = item.kind === "original" ? `${item.docId}:original` : `${item.docId}:cleaned`;
      const blob = await idbGet<Blob>(STORE_IMAGES, localRef);
      if (!blob) continue;
      try {
        const uploadedPath = await this.uploadImage(item.docId, item.kind, blob);
        const doc = await this.getDocument(item.docId);
        if (doc) {
          await this.updateDocument(item.docId, {
            originalRef: item.kind === "original" ? uploadedPath : doc.originalRef,
            cleanedRef: item.kind === "cleaned" ? uploadedPath : doc.cleanedRef,
          });
        }
        flushed += 1;
      } catch {
        remaining.push(item);
      }
    }
    await idbSet(STORE_KV, KV_PENDING, remaining);
    return flushed;
  }

  async exportAll() {
    const profile = await this.getProfile();
    const documents = await this.listDocuments();
    const bundles = await this.listBundles();
    const images: Record<string, string> = {};
    for (const doc of documents) {
      for (const ref of [doc.originalRef, doc.cleanedRef]) {
        try {
          const { bytes } = await this.getImage(ref);
          images[ref] = await blobToDataUrl(bytes);
        } catch {
          /* skip unreadable image */
        }
      }
    }
    return { profile, documents, bundles, images, exportedAt: new Date().toISOString() };
  }

  async hardReset(): Promise<void> {
    const sb = getSupabaseBrowserClient();
    const userId = this.requireUser();
    await sb.from("documents").delete().eq("user_id", userId);
    await sb.from("bundles").delete().eq("user_id", userId);
    await idbSet(STORE_KV, KV_PENDING, []);
    this.signedUrlCache.clear();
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
