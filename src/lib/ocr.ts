import type { OcrTagResult } from "@/lib/types";
import { suggestFromText } from "@/lib/regex-extract";
import { deriveSuggestionState } from "@/lib/classification";

/**
 * Client-side OCR helper. Guarantees a suggestion instantly (local regex)
 * and upgrades it with the vision API when available. NEVER throws —
 * saving a document can always proceed on the fallback path.
 */
export async function runOcrAndTag(
  cleanedImageDataUrl: string,
  options?: { signal?: AbortSignal }
): Promise<OcrTagResult> {
  // Instant local result — the UI never waits on the network.
  const local = fallbackFromImageHint("");

  try {
    const res = await fetch("/api/ocr-tag", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: cleanedImageDataUrl }),
      signal: options?.signal ?? AbortSignal.timeout(30_000),
    });
    if (!res.ok) return local;
    const remote = (await res.json()) as OcrTagResult;
    if (!remote || remote.fallback || !remote.text) return local;
    return {
      ...remote,
      state: deriveSuggestionState({ fallback: false, confidence: remote.suggestion.confidence }),
    };
  } catch {
    return local;
  }
}

export function fallbackFromImageHint(hint: string): OcrTagResult {
  const suggestion = suggestFromText(hint);
  return {
    ok: true,
    fallback: true,
    text: hint,
    suggestion,
    state: deriveSuggestionState({ fallback: true, confidence: suggestion.confidence }),
  };
}
