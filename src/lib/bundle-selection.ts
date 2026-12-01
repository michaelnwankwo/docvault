import type { BundleDocItem } from "@/lib/types";

export const BUNDLE_SELECTION_KEY = "docvault.bundle.selection";

/** Ordered doc-id selection for the Clearance Bundle Builder (persists across pages). */
export function loadSelection(): string[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(BUNDLE_SELECTION_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

export function saveSelection(ids: string[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(BUNDLE_SELECTION_KEY, JSON.stringify(ids));
}

export function toggleSelection(id: string): string[] {
  const current = loadSelection();
  const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
  saveSelection(next);
  return next;
}

export function addToSelection(id: string): string[] {
  const current = loadSelection();
  if (!current.includes(id)) {
    current.push(id);
    saveSelection(current);
  }
  return current;
}

export function clearSelection(): void {
  saveSelection([]);
}

export interface OrderedItem extends BundleDocItem {
  index: number;
}

export function reorderIds(ids: string[], from: number, to: number): string[] {
  const next = [...ids];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}
