"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Circle, Printer, ScanLine, SearchX } from "lucide-react";
import { useVault } from "@/lib/vault-context";
import { CATEGORIES, LEVELS, SEMESTERS, type Category, type DocRecord, type Level, type Semester } from "@/lib/types";
import { CATEGORY_META, CLEARANCE_CHECKLIST, LEVEL_META, SEMESTER_META } from "@/lib/constants";
import { cn, formatDate, levelLabel } from "@/lib/utils";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Separator } from "@/components/ui";
import { DocThumb } from "@/components/doc-thumb";

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "focus-ring rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      )}
    >
      {children}
    </button>
  );
}

/**
 * Printable clearance checklist for one level — the same matching logic as
 * the dashboard level cards, hardened into a sheet you can carry to the
 * clearance office.
 */
function LevelChecklist({ level, docs }: { level: Level; docs: DocRecord[] }) {
  const checklist = CLEARANCE_CHECKLIST[level] ?? [];
  if (checklist.length === 0) return null;

  const docsInLevel = docs.filter((d) => d.level === level);
  const rows = checklist.map((slot) => {
    const hit = docsInLevel.find((d) => {
      if (d.category !== slot.category) return false;
      const hay = `${d.title} ${d.tags.join(" ")}`.toLowerCase();
      return slot.match.some((m) => hay.includes(m));
    });
    return { slot, doc: hit ?? null };
  });
  const satisfied = rows.filter((r) => r.doc).length;
  const ready = satisfied === checklist.length;

  return (
    <Card className="card-avoid-break">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            Clearance Checklist — {LEVEL_META[level].label}
            <Badge variant={ready ? "success" : "warning"}>
              {ready ? "Ready" : `${satisfied}/${checklist.length}`}
            </Badge>
          </CardTitle>
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print checklist
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Every slot filled = {LEVEL_META[level].short} clearance file complete. Missing a slot?
          Scan the document and it ticks off automatically.
        </p>
      </CardHeader>
      <CardContent>
        <ul className="space-y-1.5">
          {rows.map(({ slot, doc }) => (
            <li key={slot.label} className="card-avoid-break flex items-center justify-between gap-3 rounded-md border border-border/60 px-3 py-2 text-sm">
              <span className="flex items-center gap-2.5">
                {doc ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-muted-foreground/50" />
                )}
                <span className={doc ? "" : "text-muted-foreground"}>{slot.label}</span>
              </span>
              {doc ? (
                <Link
                  href={`/document/${doc.id}`}
                  className="focus-ring max-w-[45%] truncate text-xs font-medium text-primary underline-offset-2 hover:underline"
                >
                  {doc.title}
                </Link>
              ) : (
                <Link href="/scan" className="focus-ring text-xs font-medium text-primary underline-offset-2 hover:underline">
                  Scan now
                </Link>
              )}
            </li>
          ))}
        </ul>
        <Separator className="my-3" />
        <p className="text-xs text-muted-foreground">
          Printed {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} ·
          DOCvault · signed by student: ______________________
        </p>
      </CardContent>
    </Card>
  );
}

export default function LevelPage() {
  const params = useParams<{ level: string }>();
  const router = useRouter();
  const { docs, loading, logEvent } = useVault();
  const levelParam = params.level;

  const level: Level | null = React.useMemo(
    () => (LEVELS as readonly string[]).includes(levelParam) ? (levelParam as Level) : null,
    [levelParam]
  );

  const [semester, setSemester] = React.useState<Semester | "all">("all");
  const [category, setCategory] = React.useState<Category | "all">("all");

  React.useEffect(() => {
    if (!level && levelParam) router.replace("/dashboard");
  }, [level, levelParam, router]);

  if (!level) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-muted-foreground">Loading…</div>
    );
  }

  const filtered = docs.filter((d) => {
    if (d.level !== level) return false;
    if (semester !== "all" && d.semester !== semester) return false;
    if (category !== "all" && d.category !== category) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="focus-ring inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to dashboard
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">{levelLabel(level)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {loading ? "Loading documents…" : `${filtered.length} document${filtered.length === 1 ? "" : "s"} in this level`}
          </p>
        </div>
        <Button asChild onClick={() => void logEvent("scan_started_from_level")}>
          <Link href="/scan">
            <ScanLine className="h-4 w-4" />
            Scan into this level
          </Link>
        </Button>
      </div>

      {/* Printable clearance checklist */}
      <LevelChecklist level={level} docs={docs} />

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Semester</span>
          <FilterChip active={semester === "all"} onClick={() => setSemester("all")}>
            All
          </FilterChip>
          {SEMESTERS.map((s) => (
            <FilterChip key={s} active={semester === s} onClick={() => setSemester(s)}>
              {SEMESTER_META[s].label}
            </FilterChip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Category</span>
          <FilterChip active={category === "all"} onClick={() => setCategory("all")}>
            All
          </FilterChip>
          {CATEGORIES.map((c) => (
            <FilterChip key={c} active={category === c} onClick={() => setCategory(c)}>
              {CATEGORY_META[c].emoji} {CATEGORY_META[c].label}
            </FilterChip>
          ))}
        </div>
      </div>

      {/* Document grid */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
              <SearchX className="h-5 w-5 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium">No documents match this filter</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Scan a document or adjust the semester/category filters.
              </p>
            </div>
            <Button asChild>
              <Link href="/scan">
                <ScanLine className="h-4 w-4" /> Scan a document
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((doc) => (
            <Link key={doc.id} href={`/document/${doc.id}`} className="focus-ring block">
              <Card className="h-full overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-md">
                <DocThumb
                  refPath={doc.cleanedRef}
                  alt={doc.title}
                  className="h-40 w-full border-b"
                />
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="line-clamp-2 text-sm font-semibold leading-snug">{doc.title}</h3>
                    {doc.verified && <Badge variant="success" className="shrink-0">✓</Badge>}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary">{CATEGORY_META[doc.category]?.emoji ?? "📄"} {CATEGORY_META[doc.category]?.label?.split(" ")[0] ?? doc.category}</Badge>
                    {doc.session && <Badge variant="outline">{doc.session}</Badge>}
                    <Badge variant="outline">{SEMESTER_META[doc.semester]?.label ?? doc.semester}</Badge>
                  </div>
                  <div className="mt-2.5 text-xs text-muted-foreground">
                    Archived {formatDate(doc.createdAt)}
                    {doc.source === "seed" ? " · demo record" : ""}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
