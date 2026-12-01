import type { Category, Level, Semester } from "@/lib/types";

export const APP_NAME = "DOCvault";
export const APP_TAGLINE = "Your Academic Life, Structured by Level. Built for Clearance Week.";

export const LEVEL_META: Record<Level, { label: string; short: string; order: number }> = {
  general: { label: "General Documents", short: "General", order: 0 },
  "100l": { label: "100 Level", short: "100L", order: 1 },
  "200l": { label: "200 Level", short: "200L", order: 2 },
  "300l": { label: "300 Level", short: "300L", order: 3 },
  "400l": { label: "400 Level", short: "400L", order: 4 },
  "500l": { label: "500 Level", short: "500L", order: 5 },
  "600l": { label: "600 Level", short: "600L", order: 6 },
  "700l": { label: "700 Level", short: "700L", order: 7 },
  postgrad: { label: "Postgraduate", short: "PG", order: 8 },
};

/** Full level superset (type metadata + ordering). UI selectors use the
 *  programme-scoped list from src/lib/programs.ts instead. */
export const LEVEL_ORDER: Level[] = ["general", "100l", "200l", "300l", "400l", "500l", "600l", "700l", "postgrad"];

export const SEMESTER_META: Record<Semester, { label: string }> = {
  general: { label: "General" },
  first: { label: "First Semester" },
  second: { label: "Second Semester" },
};

export const CATEGORY_META: Record<Category, { label: string; emoji: string; hint: string }> = {
  results: { label: "Results & Transcripts", emoji: "📄", hint: "Result slips, transcripts, statement of results" },
  fees: { label: "Fees & Dues Receipts", emoji: "🧾", hint: "School fees, hostel fees, departmental dues" },
  clearance: { label: "Admission & Clearance", emoji: "📋", hint: "Admission letters, clearance forms, registrations" },
  general: { label: "General Files", emoji: "📁", hint: "Certificates, IDs, NYSC, anything else" },
};

/** Expected documents per level for the clearance-completeness meter.
 *  `match` keywords test a document's title/tags so a "School Fees Receipt"
 *  slot is never satisfied by an unrelated dues receipt. */
export const CLEARANCE_CHECKLIST: Record<Level, { category: Category; label: string; match: string[] }[]> = {
  general: [
    { category: "clearance", label: "Admission Letter", match: ["admission"] },
    { category: "results", label: "O-Level Result", match: ["waec", "neco", "o-level", "statement of result"] },
    { category: "general", label: "Certificate of Origin / Birth Cert.", match: ["origin", "birth"] },
  ],
  "100l": [
    { category: "results", label: "100L Result Slip", match: ["result"] },
    { category: "fees", label: "100L School Fees Receipt", match: ["school fees"] },
    { category: "clearance", label: "100L Clearance Form", match: ["clearance", "matriculation", "registration"] },
  ],
  "200l": [
    { category: "results", label: "200L Result Slip", match: ["result"] },
    { category: "fees", label: "200L School Fees Receipt", match: ["school fees"] },
    { category: "clearance", label: "200L Clearance Form", match: ["clearance"] },
  ],
  "300l": [
    { category: "results", label: "300L Result Slip", match: ["result"] },
    { category: "fees", label: "300L School Fees Receipt", match: ["school fees"] },
    { category: "clearance", label: "300L Clearance Form", match: ["clearance", "siwes", "placement"] },
  ],
  "400l": [
    { category: "results", label: "400L Result Slip", match: ["result"] },
    { category: "fees", label: "400L School Fees Receipt", match: ["school fees"] },
    { category: "clearance", label: "400L Clearance Form", match: ["clearance", "project", "transcript", "approval"] },
  ],
  "500l": [
    { category: "results", label: "500L Result Slip", match: ["result"] },
    { category: "fees", label: "500L School Fees Receipt", match: ["school fees"] },
    { category: "clearance", label: "Final Year Clearance", match: ["clearance"] },
  ],
  "600l": [
    { category: "results", label: "600L Result Slip", match: ["result"] },
    { category: "fees", label: "600L School Fees Receipt", match: ["school fees"] },
    { category: "clearance", label: "Final Year Clearance", match: ["clearance"] },
  ],
  "700l": [
    { category: "results", label: "700L Result Slip", match: ["result"] },
    { category: "fees", label: "700L School Fees Receipt", match: ["school fees"] },
    { category: "clearance", label: "Final Year Clearance", match: ["clearance"] },
  ],
  postgrad: [
    { category: "results", label: "Postgraduate Result / Transcript", match: ["result", "transcript"] },
    { category: "fees", label: "PG School Fees Receipt", match: ["school fees", "tuition"] },
    { category: "clearance", label: "Postgraduate Clearance", match: ["clearance", "registration"] },
  ],
};

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: "layout" },
  { href: "/scan", label: "Scan Studio", icon: "scan" },
  { href: "/bundles", label: "Clearance Bundles", icon: "package" },
  { href: "/settings", label: "Settings", icon: "settings" },
] as const;

export const MAX_IMAGE_EDGE = 1600;
export const JPEG_QUALITY = 0.75;
export const FREE_DOC_LIMIT = 30;
export const PIN_SALT = "docvault-pin-v1";
export const LOCAL_USER_KEY = "docvault.session";
export const THEME_KEY = "docvault.theme";
/** Single canonical id for the local/demo vault owner (was inconsistently "local-user"). */
export const LOCAL_USER_ID = "demo-user";
