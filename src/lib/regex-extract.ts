import type { Category, Level, OcrTagSuggestion, Semester } from "@/lib/types";

/**
 * Instant, zero-cost local extraction for Nigerian academic documents.
 * Runs with or without the remote vision API — used as both the offline
 * fallback and the pre-fill layer before the API responds.
 */

const SESSION_RE = /\b(20\d{2}\s*\/\s*20\d{2})\b/g;
// Nigerian matric formats: "19/0401/025" (2/4/3), "19/0401025" (2/7), or bare 6-9 digits.
const MATRIC_RE = /\b(\d{2}\/\d{4}\/\d{3}|\d{2}\/\d{3,5}|\d{6,9})\b/g;
// ⚠ No leading `\b` before the currency symbol: ₦ (U+20A6) is not a word
// character, so `\b` after a space never matches and "₦45,000" was silently
// skipped. A prefix character class replaces it; thousands grouping is
// explicit so "₦1,000, ₦2,000" doesn't swallow the trailing comma.
const MONEY_RE = /(?:^|[^A-Za-z0-9₦])(?:NGN|N|₦)\s?(\d{1,3}(?:,\d{3})+|\d{3,})/gi;
const COURSE_RE = /\b([A-Z]{3}\s?\d{3})\b/g;
const DATE_RE = /\b(\d{1,2}[\/-]\d{1,2}[\/-](?:20)?\d{2})\b/g;
const REF_RE =
  /\b(?:receipt|ref(?:erence)?|invoice|teller|e-ticket|pin)\s*(?:no\.?|number|#)\s*[:\-]?\s*([A-Z0-9\/\-]{4,})/gi;

function firstMatchAll(re: RegExp, text: string): string[] {
  re.lastIndex = 0;
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    out.push(m[1]);
    if (out.length >= 12) break;
  }
  return out;
}

export function extractSessions(text: string): string[] {
  return firstMatchAll(SESSION_RE, text).map((s) => s.replace(/\s+/g, ""));
}

export function extractMatric(text: string): string | null {
  const all = firstMatchAll(MATRIC_RE, text);
  // Prefer slash-format matric numbers ("19/0401/025") over bare numbers.
  return all.find((v) => v.includes("/")) ?? all[0] ?? null;
}

export function extractAmounts(text: string): string[] {
  return firstMatchAll(MONEY_RE, text);
}

export function extractCourseCodes(text: string): string[] {
  return firstMatchAll(COURSE_RE, text).map((c) => c.replace(/\s+/g, " "));
}

export function extractDates(text: string): string | null {
  const found = firstMatchAll(DATE_RE, text);
  if (found.length === 0) return null;
  const raw = found[0];
  const parts = raw.split(/[\/-]/).map((p) => parseInt(p, 10));
  if (parts.length !== 3) return null;
  let [day, month, year] = parts;
  if (year < 100) year += 2000;
  if (day > 31) [day, month] = [month, day]; // tolerate MM/DD
  const iso = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(iso.getTime())) return null;
  return iso.toISOString().slice(0, 10);
}

/** Receipt/reference number first, else the money amount — "₦45,000" style. */
export function extractAmountOrRef(text: string): string | null {
  const refs = firstMatchAll(REF_RE, text);
  if (refs.length > 0) return refs[0].trim();
  const amounts = extractAmounts(text);
  if (amounts.length > 0) return `₦${amounts[0]}`;
  return null;
}

function detectCategory(text: string): Category {
  const t = text.toLowerCase();
  if (/(receipt|school fees|hostel fee|dues|bursary|payment|paid|tuition)/.test(t)) return "fees";
  if (/(result|transcript|gpa|grade|cgpa|statement of result|waec|neco|utme)/.test(t)) return "results";
  if (/(admission|clearance|registration|jamb|matriculation|call-up|nysc)/.test(t)) return "clearance";
  return "general";
}

function detectLevel(text: string): Level | null {
  const t = text.toUpperCase();
  if (/\b(POSTGRADUATE|POST-GRADUATE|MASTERS|M\.?SC|M\.?A\b|M\.?TECH|PH\.?D|PGD)/.test(t)) return "postgrad";
  const m = t.match(/\b([1-7])00\s?LEVEL\b/) ?? t.match(/\bLEVEL\s?([1-7])00\b/);
  if (m) return `${m[1]}00l` as Level;
  const yearMatch = t.match(/\bYEAR\s?([1-7])\b/);
  if (yearMatch) return `${yearMatch[1]}00l` as Level;
  return null;
}

function detectSemester(text: string): Semester {
  const t = text.toLowerCase();
  if (/first semester|1st semester|harmattan/.test(t)) return "first";
  if (/second semester|2nd semester|raining/.test(t)) return "second";
  return "general";
}

function detectLevelFromSession(session: string | null, category: Category): Level {
  if (!session) return category === "results" ? "200l" : "general";
  // "2023/2024" style session — a plausible level guess keeps the confirm flow moving.
  const year = parseInt(session.slice(0, 4), 10);
  const current = new Date().getFullYear();
  const step = Math.min(Math.max(current - year, 1), 5);
  return `${step}00l` as Level;
}

export function buildTitle(input: {
  category: Category;
  level: Level;
  session: string | null;
  courseCodes: string[];
  amounts: string[];
}): string {
  const levelWord = input.level === "general" || input.level === "postgrad" ? "" : ` ${input.level.toUpperCase().replace("L", "L")}`;
  const sessionWord = input.session ? ` ${input.session}` : "";
  switch (input.category) {
    case "results":
      return input.courseCodes.length > 0
        ? `${input.courseCodes[0]} Result Slip${levelWord}${sessionWord}`
        : `Result Slip${levelWord}${sessionWord}`;
    case "fees":
      return input.amounts.length > 0
        ? `Fee Receipt (₦${input.amounts[0]})${levelWord}${sessionWord}`
        : `Fee Receipt${levelWord}${sessionWord}`;
    case "clearance":
      return `Clearance / Admission Form${levelWord}${sessionWord}`;
    default:
      return `Academic Document${levelWord}${sessionWord}`;
  }
}

export function suggestFromText(text: string): OcrTagSuggestion {
  const clean = text.replace(/\s+/g, " ").trim();
  const session = extractSessions(clean)[0] ?? null;
  const matricNo = extractMatric(clean);
  const courseCodes = extractCourseCodes(clean);
  const amounts = extractAmounts(clean);
  const category = detectCategory(clean);
  const levelDetected = detectLevel(clean);
  const level = levelDetected ?? detectLevelFromSession(session, category);
  const semester = detectSemester(clean);
  const issuedOn = extractDates(clean);
  const amountOrRef = extractAmountOrRef(clean);

  const tags = new Set<string>();
  for (const c of courseCodes.slice(0, 3)) tags.add(c.toUpperCase());
  for (const a of amounts.slice(0, 2)) tags.add(`₦${a}`);
  if (session) tags.add(session);
  tags.add(category);

  return {
    title: buildTitle({ category, level, session, courseCodes, amounts }),
    level,
    semester,
    category,
    session,
    matric_no: matricNo,
    doc_date: issuedOn,
    amount_or_ref: amountOrRef,
    tags: Array.from(tags).slice(0, 6),
    confidence: clean.length > 40 ? 0.72 : 0.45,
  };
}

/* ------------------------------------------------------------------ */
/* Lost-Original Recovery reference extraction                        */
/* ------------------------------------------------------------------ */

export interface DocReferences {
  receiptNo: string | null;
  amounts: string[];
  dates: string[];
  session: string | null;
  matricNo: string | null;
  issuer: string | null;
  courses: string[];
  amountOrRef: string | null;
}

const ISSUER_PATTERNS: [RegExp, string][] = [
  [/BURSARY[^\n]{0,60}/i, "Bursary Department"],
  [/STUDENT AFFAIRS[^\n]{0,40}/i, "Student Affairs Division"],
  [/JOINT ADMISSIONS|JAMB[^\n]{0,30}/i, "JAMB"],
  [/WEST AFRICAN EXAMINATIONS|WAEC[^\n]{0,30}/i, "WAEC"],
  [/REGISTRY[^\n]{0,40}/i, "Registry"],
  [/STUDENTS UNION|SUG[^\n]{0,30}/i, "Students' Union Government"],
  [/DEPARTMENT OF [A-Z ]{3,40}/i, ""],
  [/UNIVERSITY OF [A-Z ]{3,40}/i, ""],
];

export function extractReferences(text: string): DocReferences {
  const clean = text.replace(/\s+/g, " ").trim();
  const refs = firstMatchAll(REF_RE, clean);
  let issuer: string | null = null;
  for (const [re, label] of ISSUER_PATTERNS) {
    re.lastIndex = 0;
    const m = re.exec(clean);
    if (m) {
      issuer = label || m[0].trim().slice(0, 60);
      break;
    }
  }
  return {
    receiptNo: refs.length > 0 ? refs[0].trim() : null,
    amounts: extractAmounts(clean).map((a) => `₦${a}`).slice(0, 3),
    dates: firstMatchAll(DATE_RE, clean).slice(0, 3),
    session: extractSessions(clean)[0] ?? null,
    matricNo: extractMatric(clean),
    issuer,
    courses: extractCourseCodes(clean).slice(0, 5),
    amountOrRef: extractAmountOrRef(clean),
  };
}
