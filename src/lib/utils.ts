import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Category, Level, VaultStats } from "@/lib/types";
import { CATEGORIES } from "@/lib/types";
import { CATEGORY_META, CLEARANCE_CHECKLIST, LEVEL_META, LEVEL_ORDER } from "@/lib/constants";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value >= 10 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function uid(prefix = ""): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}_${rand}` : rand;
}

export function todayIso(): string {
  return new Date().toISOString();
}

export function levelLabel(level: Level): string {
  return LEVEL_META[level]?.label ?? level;
}

export function categoryLabel(cat: Category): string {
  return CATEGORY_META[cat]?.label ?? cat;
}

export interface VaultDocInput {
  level: Level;
  category: Category;
  sizeBytes: number;
  title: string;
  tags: string[];
}

function slotSatisfied(
  slot: { match: string[] },
  docs: VaultDocInput[],
  level: Level,
  category: Category
): boolean {
  return docs.some((d) => {
    if (d.level !== level || d.category !== category) return false;
    const hay = `${d.title} ${d.tags.join(" ")}`.toLowerCase();
    return slot.match.some((m) => hay.includes(m));
  });
}

/**
 * Archive completeness = satisfied checklist slots across the programme's
 * levels (department-driven; defaults to the full superset).
 * A slot matches by category AND title/tag keywords (a dues receipt can
 * never satisfy a "School Fees Receipt" slot).
 */
export function computeVaultStats(docs: VaultDocInput[], levels: Level[] = LEVEL_ORDER): VaultStats {
  const perLevel = {} as VaultStats["perLevel"];
  for (const level of LEVEL_ORDER) {
    const byCategory = {} as Record<Category, number>;
    for (const cat of CATEGORIES) byCategory[cat] = 0;
    perLevel[level] = { total: 0, byCategory };
  }
  let storageBytes = 0;
  for (const d of docs) {
    const bucket = perLevel[d.level];
    if (bucket) {
      bucket.total += 1;
      bucket.byCategory[d.category] = (bucket.byCategory[d.category] ?? 0) + 1;
    }
    storageBytes += d.sizeBytes || 0;
  }

  let slots = 0;
  let satisfied = 0;
  const missing: string[] = [];
  for (const level of levels) {
    const checklist = CLEARANCE_CHECKLIST[level] ?? [];
    for (const slot of checklist) {
      slots += 1;
      if (slotSatisfied(slot, docs, level, slot.category)) {
        satisfied += 1;
      } else {
        missing.push(`${LEVEL_META[level]?.short ?? level} missing ${slot.label}`);
      }
    }
  }
  const completenessPct = slots === 0 ? 0 : Math.round((satisfied / slots) * 100);
  const missingSummary =
    missing.length === 0
      ? "Clearance ready — every checklist slot is filled"
      : missing.slice(0, 2).join(" · ") + (missing.length > 2 ? ` · +${missing.length - 2} more` : "");

  return {
    totalDocs: docs.length,
    storageBytes,
    completenessPct,
    missingSummary,
    perLevel,
  };
}

/**
 * Bounds a promise with a timeout. Used by vault hydration so a hung network
 * call can never leave a loading gate ("Opening your vault…") stuck forever.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)),
      ms
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function safeFileName(input: string): string {
  return (
    input
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-")
      .slice(0, 60)
      .toLowerCase() || "docvault-file"
  );
}
