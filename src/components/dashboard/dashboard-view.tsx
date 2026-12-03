"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CloudUpload,
  Database,
  FileStack,
  Files,
  FolderTree,
  PackagePlus,
  ScanLine,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useVault } from "@/lib/vault-context";
import { CATEGORIES, type Category, type Level } from "@/lib/types";
import { CATEGORY_META, CLEARANCE_CHECKLIST, LEVEL_META, LEVEL_ORDER } from "@/lib/constants";
import { cn, formatBytes, formatDate, levelLabel } from "@/lib/utils";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Progress } from "@/components/ui";

function KpiCard({
  icon: Icon,
  label,
  value,
  sub,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub?: string;
  children?: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
            <div className="mt-1.5 text-2xl font-bold leading-none tabular-nums">{value}</div>
            {sub && <div className="mt-1.5 text-xs text-muted-foreground">{sub}</div>}
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-primary">
            <Icon className="h-4.5 w-4.5" />
          </div>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

function LevelCard({ level }: { level: Level }) {
  const { docs, stats } = useVault();
  const meta = LEVEL_META[level];
  const bucket = stats.perLevel[level];
  const checklist = CLEARANCE_CHECKLIST[level] ?? [];
  const docsInLevel = docs.filter((d) => d.level === level);

  const satisfied = checklist.filter((slot) =>
    docsInLevel.some((d) => {
      if (d.category !== slot.category) return false;
      const hay = `${d.title} ${d.tags.join(" ")}`.toLowerCase();
      return slot.match.some((m) => hay.includes(m));
    })
  ).length;
  const ready = checklist.length > 0 && satisfied === checklist.length;

  return (
    <Link href={`/vault/${level}`} className="focus-ring block">
      <Card className={cn("h-full transition-all hover:-translate-y-0.5 hover:shadow-md", ready && "border-primary/40")}>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold">{meta.short === "General" ? "General" : meta.short}</div>
            <Badge variant={ready ? "success" : "warning"}>{ready ? "Ready" : `${satisfied} of ${checklist.length}`}</Badge>
          </div>
          <div className="mt-3 flex items-end gap-1.5">
            <span className="text-2xl font-bold leading-none tabular-nums">{bucket?.total ?? 0}</span>
            <span className="pb-0.5 text-xs text-muted-foreground">docs</span>
          </div>
          <div className="mt-3 space-y-1">
            {CATEGORIES.map((cat) => {
              const count = bucket?.byCategory[cat] ?? 0;
              return (
                <div key={cat} className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">{CATEGORY_META[cat].emoji} {CATEGORY_META[cat].label.split(" ")[0]}</span>
                  <span className={cn("font-medium tabular-nums", count > 0 ? "text-foreground" : "text-muted-foreground/50")}>{count}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-end whitespace-nowrap text-[11px] font-medium text-primary">
            Open level <ArrowRight className="ml-1 h-3 w-3" />
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

export function DashboardView() {
  const router = useRouter();
  const { profile, docs, stats, visibleLevels, loading, pendingUploads, flushPending, logEvent } = useVault();
  const [query, setQuery] = React.useState("");

  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return docs
      .filter((d) => {
        const hay = `${d.title} ${d.tags.join(" ")} ${d.ocrText} ${d.session ?? ""} ${d.matricNo ?? ""} ${d.physicalLocation ?? ""}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 8);
  }, [query, docs]);

  const firstName = (profile?.fullName ?? "Student").split(" ")[0];
  const recent = docs.slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome back, {firstName} 👋
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {stats.missingSummary}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/bundles">
              <PackagePlus className="h-4 w-4" />
              Build Clearance Bundle
            </Link>
          </Button>
          <Button asChild onClick={() => void logEvent("scan_started_from_dashboard")}>
            <Link href="/scan">
              <ScanLine className="h-4 w-4" />
              Scan Document
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          icon={FileStack}
          label="Total Archived"
          value={loading ? "…" : String(stats.totalDocs)}
          sub="documents in your vault"
        />
        <KpiCard
          icon={Database}
          label="Storage Used"
          value={formatBytes(stats.storageBytes)}
          sub="original + cleaned copies"
        />
        <KpiCard
          icon={ShieldCheck}
          label="Clearance Readiness"
          value={`${stats.completenessPct}%`}
          sub="checklist slots satisfied"
        >
          <Progress value={stats.completenessPct} className="mt-3" />
        </KpiCard>
        <KpiCard
          icon={pendingUploads > 0 ? CloudUpload : Files}
          label="Sync Status"
          value={pendingUploads > 0 ? `${pendingUploads} pending` : "Up to date"}
          sub={`${stats.totalDocs} document${stats.totalDocs === 1 ? "" : "s"} in vault`}
        >
          {pendingUploads > 0 && (
            <Button size="sm" variant="outline" className="mt-3 w-full" onClick={() => void flushPending()}>
              <CloudUpload className="h-3.5 w-3.5" /> Retry uploads
            </Button>
          )}
        </KpiCard>
      </div>

      {/* Quick actions + search */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder='Search everything… try "45,000" or "CSC 304" or "hostel"'
                className="focus-ring h-11 w-full rounded-md border border-border/60 bg-secondary/25 pl-9 pr-3 text-sm shadow-sm placeholder:text-muted-foreground"
              />
              {results.length > 0 && (
                <div className="absolute inset-x-0 top-12 z-20 overflow-hidden rounded-md border bg-card shadow-lg">
                  {results.map((doc) => (
                    <button
                      key={doc.id}
                      onClick={() => {
                        void logEvent("search_opened_document", { query });
                        router.push(`/document/${doc.id}`);
                      }}
                      className="flex w-full items-center justify-between gap-3 border-b px-3 py-2.5 text-left last:border-b-0 hover:bg-accent"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{doc.title}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {LEVEL_META[doc.level]?.short ?? doc.level} · {CATEGORY_META[doc.category]?.label ?? doc.category}
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" asChild>
                <Link href="/vault/general">
                  <FolderTree className="h-4 w-4" />
                  Browse Vault
                </Link>
              </Button>
              <Button asChild>
                <Link href="/scan">
                  <ScanLine className="h-4 w-4" />
                  + Scan Document
                </Link>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Level timeline */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Level Timeline</h2>
          <span className="text-xs text-muted-foreground">
            Scoped to your programme · organized the way clearance works
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {visibleLevels.map((level) => (
            <LevelCard key={level} level={level} />
          ))}
        </div>
      </div>

      {/* Recent activity */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Newly Vaulted Documents</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {recent.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-muted-foreground">Nothing archived yet.</p>
              <Button className="mt-3" asChild>
                <Link href="/scan">
                  <ScanLine className="h-4 w-4" /> Scan your first document
                </Link>
              </Button>
            </div>
          ) : (
            <ul className="divide-y">
              {recent.map((doc) => (
                <li key={doc.id}>
                  <Link
                    href={`/document/${doc.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-secondary/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent text-sm">
                        {CATEGORY_META[doc.category]?.emoji ?? "📄"}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{doc.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {levelLabel(doc.level)} · {formatDate(doc.createdAt)}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {doc.verified && <Badge variant="success">✓ Verified</Badge>}
                      <Badge variant="secondary">{CATEGORY_META[doc.category]?.label?.split(" ")[0] ?? doc.category}</Badge>
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export type { Level, Category };
