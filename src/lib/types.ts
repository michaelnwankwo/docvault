/**
 * DOCvault — core domain model.
 * Single source of truth for every record shape in the app.
 */

export const LEVELS = ["general", "100l", "200l", "300l", "400l", "500l", "600l", "700l", "postgrad"] as const;
export type Level = (typeof LEVELS)[number];

/** Accepts any persisted/stale value and returns a valid Level (never throws). */
export function coerceLevel(value: unknown, fallback: Level = "general"): Level {
  return (LEVELS as readonly string[]).includes(value as string) ? (value as Level) : fallback;
}

/**
 * Programme-length track used for department-driven level resolution.
 * "auto" detects from department/faculty; "4"–"7" are manual overrides
 * in years; "postgrad" scopes the vault to General + Postgraduate.
 */
export type ProgramTrack = "auto" | "4" | "5" | "6" | "7" | "postgrad";

export const SEMESTERS = ["general", "first", "second"] as const;
export type Semester = (typeof SEMESTERS)[number];

export const CATEGORIES = ["results", "fees", "clearance", "general"] as const;
export type Category = (typeof CATEGORIES)[number];

export type DocSource = "camera" | "upload" | "seed";
export type ImageKind = "original" | "cleaned";

/** How the document's metadata was determined. */
export type MetadataSource = "ai" | "regex" | "manual";

/** Suggestion lifecycle state (the Suggestion State Machine). */
export type SuggestionState = "auto" | "review" | "manual";

export interface DocRecord {
  id: string;
  userId: string;
  title: string;
  level: Level;
  semester: Semester;
  category: Category;
  session: string | null;
  matricNo: string | null;
  tags: string[];
  ocrText: string;
  issuedOn: string | null;
  source: DocSource;
  /** Backend-specific image reference (IndexedDB key or Supabase storage path). */
  originalRef: string;
  cleanedRef: string;
  sizeBytes: number;
  verified: boolean;
  createdAt: string;
  updatedAt: string;
  /** AI/classification lifecycle fields. */
  ocrConfidence: number | null;
  metadataSource: MetadataSource;
  needsReview: boolean;
  amountRef: string | null;
  contentHash: string | null;
  /** Where the physical paper original is kept ("Blue Flat File — Top Drawer"). */
  physicalLocation: string | null;
}

/** Quick-fill presets for hardcopy / physical storage locations. */
export const PHYSICAL_LOCATION_PRESETS = [
  "Blue Flat File — Top Drawer",
  "Hostel Wardrobe Box",
  "Left with Faculty Officer",
  "200L Clearance Folder",
  "Departmental Office Shelf",
  "Personal Document Safe",
] as const;

export interface NewDocInput {
  title: string;
  level: Level;
  semester: Semester;
  category: Category;
  session: string | null;
  matricNo: string | null;
  tags: string[];
  ocrText: string;
  issuedOn: string | null;
  source: DocSource;
  original: Blob;
  cleaned: Blob;
  /** Optional classification lifecycle fields (defaults: manual / needs review). */
  ocrConfidence?: number | null;
  metadataSource?: MetadataSource;
  needsReview?: boolean;
  amountRef?: string | null;
  contentHash?: string | null;
  /** Hardcopy / physical storage location (optional). */
  physicalLocation?: string | null;
}

export interface Profile {
  userId: string;
  fullName: string;
  matricNo: string;
  university: string;
  faculty: string;
  department: string;
  currentLevel: Level;
  /** Programme-length override ("auto" = resolve from department/faculty). */
  programTrack: ProgramTrack;
  email: string;
  pinHash: string | null;
  createdAt: string;
}

export interface BundleDocItem {
  docId: string;
  title: string;
  level: Level;
  category: Category;
}

export interface BundleRecord {
  id: string;
  userId: string;
  name: string;
  items: BundleDocItem[];
  createdAt: string;
  /** Generated PDF reference (may be null if never compiled to storage). */
  pdfRef: string | null;
}

export interface UsageEvent {
  id: string;
  userId: string;
  event: string;
  meta: Record<string, string | number | boolean | null>;
  createdAt: string;
}

/**
 * Unified AI/regex classification contract:
 * `/api/ocr-tag` returns exactly these fields.
 */
export interface OcrTagSuggestion {
  title: string;
  level: Level;
  semester: Semester;
  category: Category;
  session: string | null;
  matric_no: string | null;
  doc_date: string | null;
  amount_or_ref: string | null;
  tags: string[];
  confidence: number;
}

export interface OcrTagResult {
  ok: boolean;
  /** True when the remote vision API was unavailable and local extraction ran. */
  fallback: boolean;
  text: string;
  suggestion: OcrTagSuggestion;
  /** Derived by the Suggestion State Machine (auto | review | manual). */
  state: SuggestionState;
}

export interface LuminanceReport {
  avgLuminance: number;
  dark: boolean;
  glare: boolean;
}

export interface CropPoint {
  x: number;
  y: number;
}

export interface EnhanceOptions {
  grayscale: boolean;
  brightness: number; // -100..100
  contrast: number; // 0.5..2.0
  sharpen: number; // 0..1
}

export const DEFAULT_ENHANCE: EnhanceOptions = {
  grayscale: false,
  brightness: 0,
  contrast: 1.15,
  sharpen: 0.35,
};

export interface VaultStats {
  totalDocs: number;
  storageBytes: number;
  completenessPct: number;
  missingSummary: string;
  perLevel: Record<Level, { total: number; byCategory: Record<Category, number> }>;
}
