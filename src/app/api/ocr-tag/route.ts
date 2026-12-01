import { NextResponse } from "next/server";
import { suggestFromText } from "@/lib/regex-extract";
import { deriveSuggestionState, mergeSuggestion } from "@/lib/classification";
import type { OcrTagResult, OcrTagSuggestion } from "@/lib/types";

export const runtime = "nodejs";

const MAX_PAYLOAD_BYTES = 8 * 1024 * 1024; // 8MB base64 guard

interface OcrRequestBody {
  image?: string; // data URL or raw base64
  mimeType?: string;
  hintText?: string;
}

function stripDataUrl(input: string): { base64: string; mime: string } {
  const match = input.match(/^data:([^;]+);base64,(.+)$/);
  if (match) return { base64: match[2], mime: match[1] };
  return { base64: input, mime: "image/jpeg" };
}

function extractJson(text: string): Record<string, unknown> | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function fallbackResult(text: string): OcrTagResult {
  const suggestion = suggestFromText(text);
  return {
    ok: true,
    fallback: true,
    text,
    suggestion,
    state: deriveSuggestionState({ fallback: true, confidence: suggestion.confidence }),
  };
}

/**
 * POST /api/ocr-tag
 * One Gemini Flash Vision call → extracted text + metadata suggestion:
 *   { title, level, semester, category, session, matric_no, doc_date,
 *     amount_or_ref, tags[], confidence }
 * If the API key is missing, the quota is exhausted, or anything throws,
 * the response is a graceful local-regex fallback — never a 500, and the
 * document save flow is never blocked by this route.
 */
export async function POST(request: Request) {
  let body: OcrRequestBody;
  try {
    body = (await request.json()) as OcrRequestBody;
  } catch {
    return NextResponse.json<OcrTagResult>(fallbackResult(""), { status: 200 });
  }

  const rawImage = body.image ?? "";
  if (rawImage.length > MAX_PAYLOAD_BYTES) {
    return NextResponse.json<OcrTagResult>(fallbackResult(body.hintText ?? ""), { status: 200 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";

  if (!apiKey || rawImage.length === 0) {
    return NextResponse.json<OcrTagResult>(fallbackResult(body.hintText ?? ""));
  }

  try {
    const { base64, mime } = stripDataUrl(rawImage);
    const prompt = [
      "You are a document OCR engine for Nigerian university academic documents.",
      "Extract ALL visible text from this document image, then infer metadata.",
      'Respond ONLY with JSON: {"text": string, "title": string, "level": "general|100l|200l|300l|400l|500l|600l|700l|postgrad",',
      '"semester": "general|first|second", "category": "results|fees|clearance|general",',
      '"session": string|null (format 2023/2024), "matric_no": string|null (format 19/0401/025),',
      '"doc_date": string|null (YYYY-MM-DD), "amount_or_ref": string|null (receipt/reference number if present, else the money amount like "₦45,000"),',
      '"tags": string[], "confidence": number}',
      "Titles should read like 'CSC 211 Result Slip' or 'Fee Receipt (N45,000)'.",
      "Set confidence honestly: 0.9+ only when classification is unambiguous.",
    ].join(" ");

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mime, data: base64 } },
              ],
            },
          ],
          generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
        }),
        signal: AbortSignal.timeout(25_000),
      }
    );

    if (!response.ok) {
      return NextResponse.json<OcrTagResult>(fallbackResult(body.hintText ?? ""));
    }

    const payload = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    const parsed = extractJson(text);
    if (!parsed) return NextResponse.json<OcrTagResult>(fallbackResult(text.slice(0, 4000)));

    const local = suggestFromText(String(parsed.text ?? body.hintText ?? ""));
    const remote: Partial<OcrTagSuggestion> = {
      title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title : undefined,
      level: (["general", "100l", "200l", "300l", "400l", "500l", "600l", "700l", "postgrad"] as const).includes(
        parsed.level as never
      )
        ? (parsed.level as OcrTagSuggestion["level"])
        : undefined,
      semester: (["general", "first", "second"] as const).includes(parsed.semester as never)
        ? (parsed.semester as OcrTagSuggestion["semester"])
        : undefined,
      category: (["results", "fees", "clearance", "general"] as const).includes(parsed.category as never)
        ? (parsed.category as OcrTagSuggestion["category"])
        : undefined,
      session: typeof parsed.session === "string" && parsed.session.trim() ? parsed.session : undefined,
      matric_no:
        typeof parsed.matric_no === "string" && parsed.matric_no.trim()
          ? parsed.matric_no
          : typeof parsed.matricNo === "string" && parsed.matricNo.trim()
            ? parsed.matricNo
            : undefined,
      doc_date:
        typeof parsed.doc_date === "string" && parsed.doc_date.trim()
          ? parsed.doc_date
          : typeof parsed.issuedOn === "string" && parsed.issuedOn.trim()
            ? parsed.issuedOn
            : undefined,
      amount_or_ref:
        typeof parsed.amount_or_ref === "string" && parsed.amount_or_ref.trim()
          ? parsed.amount_or_ref
          : undefined,
      tags: Array.isArray(parsed.tags)
        ? (parsed.tags as unknown[]).slice(0, 6).map((t) => String(t))
        : undefined,
    };
    const suggestion = mergeSuggestion(local, remote);
    if (typeof parsed.confidence === "number" && Number.isFinite(parsed.confidence)) {
      suggestion.confidence = parsed.confidence;
    } else {
      suggestion.confidence = 0.85;
    }

    return NextResponse.json<OcrTagResult>({
      ok: true,
      fallback: false,
      text: String(parsed.text ?? ""),
      suggestion,
      state: deriveSuggestionState({ fallback: false, confidence: suggestion.confidence }),
    });
  } catch {
    return NextResponse.json<OcrTagResult>(fallbackResult(body.hintText ?? ""));
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "docvault-ocr-tag",
    visionConfigured: Boolean(process.env.GEMINI_API_KEY),
    model: process.env.GEMINI_MODEL || "gemini-2.0-flash",
  });
}
