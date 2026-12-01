import type { Level, ProgramTrack } from "@/lib/types";
import { LEVEL_ORDER } from "@/lib/constants";

/**
 * Department-Driven Level Resolution.
 *
 * Nigerian university programme durations:
 *   4 years — B.Sc / B.A / B.Ed (Sciences, Arts, Social Sciences, Management…)
 *   5 years — B.Eng / B.Tech / B.Arch / Law / Agriculture / Environmental…
 *   6 years — MBBS / BDS / DVM / Pharm.D
 *   7 years — Optometry (OD) and other 7-year clinical tracks
 *
 * The student's vault scope ("general" + 100L…N00L) is derived from the
 * department/faculty, with a manual override on the profile for custom or
 * unrecognized programmes. Unrecognized departments fall back to the
 * standard 4-year track — never crash, always overridable.
 */

export const PROGRAM_TRACKS: ProgramTrack[] = ["auto", "4", "5", "6", "7", "postgrad"];

/** Accepts any persisted/stale value and returns a valid ProgramTrack (never throws). */
export function coerceProgramTrack(value: unknown): ProgramTrack {
  return (PROGRAM_TRACKS as string[]).includes(value as string) ? (value as ProgramTrack) : "auto";
}

export const PROGRAM_TRACK_META: Record<ProgramTrack, { label: string; hint: string }> = {
  auto: {
    label: "Auto — detect from department",
    hint: "Uses standard Nigerian programme durations for your department/faculty.",
  },
  "4": { label: "4-year programme (B.Sc / B.A / B.Ed)", hint: "Vault: General + 100L–400L." },
  "5": { label: "5-year programme (B.Eng / B.Arch / Law)", hint: "Vault: General + 100L–500L." },
  "6": { label: "6-year programme (MBBS / BDS / Vet / Pharm)", hint: "Vault: General + 100L–600L." },
  "7": { label: "7-year programme (Optometry / OD)", hint: "Vault: General + 100L–700L." },
  postgrad: { label: "Postgraduate (M.Sc / Ph.D / PGD)", hint: "Vault: General + Postgraduate." },
};

/** Explicit exception lists; anything else is the standard 4-year degree. */
const POSTGRAD_RE = /\b(postgraduate|post-graduate|post grad|m\.?sc|m\.?a\b|m\.?tech|mba|m\.?ed\b|ph\.?d|pgd|doctorate|masters)\b/i;
const SEVEN_YEAR_RE = /\b(optometry|optometrist|doctor of optometry|od programme)\b/i;
const SIX_YEAR_RE = /\b(medicine|surgery|mbbs|mbchb|dentistry|dental|veterinary|veterinarian|dvm|pharmacy|pharm\.?d)\b/i;
const FIVE_YEAR_RE =
  /\b(engineer\w*|architec\w*|environ\w*|agric\w*|law|legal studies|surveying|surveyor|geoinf\w*|estate management|urban and regional planning|regional planning|technical education|industrial design|building technology|quantity surveying)\b/i;

/** Resolved undergraduate length, or "postgrad". */
export type ResolvedTrack = "4" | "5" | "6" | "7" | "postgrad";

export function detectTrack(department: string, faculty: string): ResolvedTrack {
  const hay = `${faculty} ${department}`.trim();
  if (POSTGRAD_RE.test(hay)) return "postgrad";
  if (SEVEN_YEAR_RE.test(hay)) return "7";
  if (SIX_YEAR_RE.test(hay)) return "6";
  if (FIVE_YEAR_RE.test(hay)) return "5";
  return "4";
}

/** Applies the manual override first, then department detection. */
export function resolveTrack(input: {
  department?: string | null;
  faculty?: string | null;
  programTrack?: ProgramTrack | null;
}): ResolvedTrack {
  const track = input.programTrack ?? "auto";
  if (track !== "auto") return track;
  return detectTrack(input.department ?? "", input.faculty ?? "");
}

/** ["general", "100l"…] for undergrad tracks, or ["general", "postgrad"]. */
export function levelsForTrack(track: ResolvedTrack): Level[] {
  if (track === "postgrad") return ["general", "postgrad"];
  const years = Number(track);
  const levels: Level[] = ["general"];
  for (let y = 1; y <= years; y += 1) levels.push(`${y}00l` as Level);
  return levels;
}

/** Level selectors for a profile — safe default = standard 4-year track. */
export function programLevelsForProfile(input: {
  department?: string | null;
  faculty?: string | null;
  programTrack?: ProgramTrack | null;
} | null): Level[] {
  return levelsForTrack(resolveTrack(input ?? {}));
}

/**
 * Levels shown in vault browsing = programme scope, plus "general", plus any
 * level that already holds documents (never hide a stored file because the
 * profile changed).
 */
export function visibleVaultLevels(
  profile: { department?: string | null; faculty?: string | null; programTrack?: ProgramTrack | null } | null,
  docs: { level: Level }[]
): Level[] {
  const scoped = new Set<Level>(profile ? programLevelsForProfile(profile) : levelsForTrack("4"));
  for (const d of docs) scoped.add(d.level);
  return LEVEL_ORDER.filter((l) => scoped.has(l));
}
