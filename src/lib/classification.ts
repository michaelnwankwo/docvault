import type { DocRecord, MetadataSource, OcrTagSuggestion, SuggestionState } from "@/lib/types";

/**
 * The Suggestion State Machine — the single source of truth for how a
 * classification result is trusted, presented and persisted.
 *
 *   confidence >= 0.8 with a clear AI classification -> "auto"   (AI filed, 1-tap confirm)
 *   0.5 <= confidence < 0.8 or regex-only/partial   -> "review" (needs review, pre-filled + highlighted)
 *   API failure/timeout or confidence < 0.5         -> "manual" (empty selects, never silent defaults)
 */

export function deriveSuggestionState(input: {
  fallback: boolean;
  confidence: number;
}): SuggestionState {
  if (!Number.isFinite(input.confidence) || input.confidence < 0.5) return "manual";
  if (input.fallback) return "review";
  return input.confidence >= 0.8 ? "auto" : "review";
}

/** How metadata should be stamped when a document is saved. */
export function deriveSaveStamp(
  state: SuggestionState | null,
  fallback: boolean,
  userEdited: boolean
): { metadataSource: MetadataSource; needsReview: boolean } {
  if (userEdited) return { metadataSource: "manual", needsReview: false };
  if (state === "auto") return { metadataSource: fallback ? "regex" : "ai", needsReview: false };
  if (state === "review") return { metadataSource: fallback ? "regex" : "ai", needsReview: true };
  // "manual" state or no classification resolved yet.
  return { metadataSource: "manual", needsReview: true };
}

/** Vision result overrides regex extraction only for fields it actually returns. */
export function mergeSuggestion(
  local: OcrTagSuggestion,
  remote: Partial<OcrTagSuggestion> | null | undefined
): OcrTagSuggestion {
  const merged: OcrTagSuggestion = { ...local };
  if (!remote) return merged;
  const keys: (keyof OcrTagSuggestion)[] = [
    "title",
    "level",
    "semester",
    "category",
    "session",
    "matric_no",
    "doc_date",
    "amount_or_ref",
    "tags",
  ];
  for (const key of keys) {
    const value = remote[key];
    const empty =
      value === null ||
      value === undefined ||
      value === "" ||
      (Array.isArray(value) && value.length === 0);
    if (!empty) {
      (merged as unknown as Record<string, unknown>)[key] = value;
    }
  }
  if (typeof remote.confidence === "number" && Number.isFinite(remote.confidence)) {
    merged.confidence = remote.confidence;
  }
  return merged;
}

function fnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * Normalized signature for duplicate detection. SHA-256 when available
 * (secure context), deterministic FNV-1a fallback otherwise.
 */
export async function computeContentHash(input: {
  title: string;
  category: string;
  session: string | null;
  matricNo: string | null;
  amountRef: string | null;
}): Promise<string> {
  const norm = [input.title, input.category, input.session ?? "", input.matricNo ?? "", input.amountRef ?? ""]
    .map((s) => s.toLowerCase().replace(/[\s₦,._\-]+/g, ""))
    .join("|");
  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(norm));
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    /* fall through */
  }
  return `fnv-${fnv1a(norm)}`;
}

/**
 * Value-normalized amount comparison: "₦45,000.00", "45,000" and "45000"
 * collapse to the same token (numeric), while non-numeric references
 * ("UG/2024/08871") fall back to a whitespace-normalized string token.
 */
function normalizeAmountToken(value: string | null | undefined): string {
  const raw = (value ?? "").trim().toLowerCase();
  if (!raw) return "";
  const stripped = raw
    .replace(/₦|\bngn\b|\bnaira\b/g, "")
    .replace(/[\s,]/g, "");
  if (/^[+-]?\d+(\.\d+)?$/.test(stripped)) return `num:${Number.parseFloat(stripped)}`;
  return `str:${raw.replace(/\s+/g, " ")}`;
}

/** Exact-hash matches plus near-duplicates (same matric+category+session with same amount/title). */
export function findDuplicateCandidates(
  docs: DocRecord[],
  probe: {
    contentHash: string | null;
    title: string;
    category: string;
    session: string | null;
    matricNo: string | null;
    amountRef: string | null;
    excludeId?: string;
  }
): DocRecord[] {
  return docs.filter((d) => {
    if (probe.excludeId && d.id === probe.excludeId) return false;
    if (probe.contentHash && d.contentHash && d.contentHash === probe.contentHash) return true;
    const sameCore =
      d.category === probe.category &&
      (d.matricNo ?? "") === (probe.matricNo ?? "") &&
      (d.session ?? "") === (probe.session ?? "");
    if (!sameCore) return false;
    const probeAmount = normalizeAmountToken(probe.amountRef);
    const amountHit =
      probeAmount.length > 0 && normalizeAmountToken(d.amountRef) === probeAmount;
    const titleHit = d.title.trim().toLowerCase() === probe.title.trim().toLowerCase();
    return amountHit || titleHit;
  });
}

export const STATE_LABELS: Record<SuggestionState, { label: string; hint: string }> = {
  auto: { label: "AI filed", hint: "High-confidence classification — confirm or override below." },
  review: { label: "Needs review", hint: "Partial classification — check level & category before saving." },
  manual: { label: "Manual entry", hint: "Classification unavailable — your picks are final." },
};
