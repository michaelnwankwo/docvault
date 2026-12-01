"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ClipboardList,
  FileDown,
  FileText,
  Loader2,
  PackagePlus,
  ScanLine,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useVault } from "@/lib/vault-context";
import { getBackend } from "@/lib/data/storage";
import { buildClearanceBundle, bundleToBlob, type BundleSourceItem } from "@/lib/pdf-engine";
import {
  clearSelection,
  loadSelection,
  reorderIds,
  saveSelection,
  toggleSelection,
} from "@/lib/bundle-selection";
import type { BundleRecord, Level } from "@/lib/types";
import { CATEGORY_META, LEVEL_META, LOCAL_USER_ID } from "@/lib/constants";
import { cn, downloadBlob, formatDate, formatDateTime, safeFileName, uid } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Separator,
} from "@/components/ui";

export function BundleBuilder() {
  const { docs, profile, logEvent, loading, visibleLevels } = useVault();
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [levelFilter, setLevelFilter] = React.useState<Level | "all">("all");
  const [query, setQuery] = React.useState("");
  const [bundleName, setBundleName] = React.useState("Final Year Clearance Bundle");
  const [compiling, setCompiling] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [history, setHistory] = React.useState<BundleRecord[]>([]);
  const dragFrom = React.useRef<number | null>(null);

  React.useEffect(() => {
    setSelectedIds(loadSelection());
    (async () => {
      try {
        const backend = await getBackend();
        setHistory(await backend.listBundles());
      } catch {
        /* history optional */
      }
    })();
  }, []);

  const sync = (ids: string[]) => {
    setSelectedIds(ids);
    saveSelection(ids);
  };

  const selectedDocs = selectedIds
    .map((id) => docs.find((d) => d.id === id))
    .filter((d): d is NonNullable<typeof d> => Boolean(d));

  const candidates = docs.filter((d) => {
    if (levelFilter !== "all" && d.level !== levelFilter) return false;
    const q = query.trim().toLowerCase();
    if (q.length >= 2) {
      const hay = `${d.title} ${d.tags.join(" ")} ${d.ocrText}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const move = (index: number, dir: -1 | 1) => {
    const to = index + dir;
    if (to < 0 || to >= selectedIds.length) return;
    sync(reorderIds(selectedIds, index, to));
  };

  const onDrop = (index: number) => {
    if (dragFrom.current === null) return;
    sync(reorderIds(selectedIds, dragFrom.current, index));
    dragFrom.current = null;
  };

  const compile = async () => {
    if (selectedDocs.length === 0) {
      setNotice("Select at least one document first.");
      return;
    }
    setCompiling(true);
    setNotice(null);
    try {
      const backend = await getBackend();
      const items: BundleSourceItem[] = [];
      for (const doc of selectedDocs) {
        const { bytes } = await backend.getImage(doc.cleanedRef);
        items.push({
          docId: doc.id,
          title: doc.title,
          level: doc.level,
          category: doc.category,
          bytes: new Uint8Array(await bytes.arrayBuffer()),
          mime: "image/jpeg",
        });
      }
      const pdfBytes = await buildClearanceBundle(
        {
          fullName: profile?.fullName ?? "Student",
          matricNo: profile?.matricNo ?? "—",
          university: profile?.university ?? "—",
          faculty: profile?.faculty ?? "—",
          department: profile?.department ?? "—",
        },
        items
      );
      downloadBlob(bundleToBlob(pdfBytes), `${safeFileName(bundleName)}.pdf`);

      const record: BundleRecord = {
        id: uid("bundle"),
        userId: profile?.userId ?? LOCAL_USER_ID,
        name: bundleName,
        items: selectedDocs.map((d) => ({
          docId: d.id,
          title: d.title,
          level: d.level,
          category: d.category,
        })),
        createdAt: new Date().toISOString(),
        pdfRef: null,
      };
      await backend.saveBundle(record);
      setHistory((h) => [record, ...h]);
      await logEvent("bundle_generated", { documents: items.length, name: bundleName });
      setNotice(`🎉 "${bundleName}" compiled — ${items.length} pages + cover sheet. Check your downloads.`);
    } catch (err) {
      setNotice(err instanceof Error ? `Compile failed: ${err.message}` : "Compile failed — try again.");
    } finally {
      setCompiling(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clearance Bundle Builder</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Select documents across any level, order them, and compile one official PDF with a
            DOCvault cover sheet.
          </p>
        </div>
        <Button size="lg" onClick={() => void compile()} disabled={compiling || selectedDocs.length === 0}>
          {compiling ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Compile Bundle PDF ({selectedDocs.length})
        </Button>
      </div>

      {notice && (
        <div className="rounded-md border border-primary/30 bg-accent px-4 py-2.5 text-sm">{notice}</div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Document picker */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <PackagePlus className="h-4 w-4 text-primary" />
                Select Documents
              </CardTitle>
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search…"
                className="h-9 w-48"
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-2">
              {(["all", ...visibleLevels] as const).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setLevelFilter(lvl as Level | "all")}
                  className={cn(
                    "focus-ring rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                    levelFilter === lvl
                      ? "border-primary bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent"
                  )}
                >
                  {lvl === "all" ? "All levels" : LEVEL_META[lvl].short}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading documents…
              </div>
            ) : candidates.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <FileText className="h-8 w-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">No documents match.</p>
                <Button variant="outline" asChild>
                  <Link href="/scan">
                    <ScanLine className="h-4 w-4" /> Scan documents
                  </Link>
                </Button>
              </div>
            ) : (
              <ul className="max-h-[560px] divide-y overflow-y-auto scrollbar-thin">
                {candidates.map((doc) => {
                  const checked = selectedIds.includes(doc.id);
                  return (
                    <li key={doc.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-1 py-2.5 hover:bg-secondary/50">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => sync(toggleSelection(doc.id))}
                          className="h-4 w-4 rounded border-input accent-[hsl(var(--primary))]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{doc.title}</div>
                          <div className="text-xs text-muted-foreground">
                            {LEVEL_META[doc.level]?.short ?? doc.level} · {CATEGORY_META[doc.category]?.label ?? doc.category}
                            {doc.session ? ` · ${doc.session}` : ""}
                          </div>
                        </div>
                        {checked && <Badge variant="success">✓</Badge>}
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Order + cover preview */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ClipboardList className="h-4 w-4 text-primary" />
                  Bundle Sequence
                </CardTitle>
                {selectedIds.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => { clearSelection(); sync([]); }}>
                    Clear all
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="bundle-name">Bundle name</Label>
                <Input
                  id="bundle-name"
                  value={bundleName}
                  onChange={(e) => setBundleName(e.target.value)}
                />
              </div>

              {selectedDocs.length === 0 ? (
                <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                  Tick documents on the left — they&apos;ll appear here in compile order.
                  Drag or use the arrows to reorder.
                </p>
              ) : (
                <ul className="space-y-2">
                  {selectedDocs.map((doc, index) => (
                    <li
                      key={doc.id}
                      draggable
                      onDragStart={() => (dragFrom.current = index)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => onDrop(index)}
                      className="flex cursor-grab items-center gap-2 rounded-md border bg-card px-3 py-2 shadow-sm active:cursor-grabbing"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-accent text-xs font-semibold text-primary">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium">{doc.title}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {LEVEL_META[doc.level]?.short ?? doc.level} · {CATEGORY_META[doc.category]?.label?.split(" ")[0] ?? doc.category}
                        </div>
                      </div>
                      <button onClick={() => move(index, -1)} className="focus-ring rounded p-1 hover:bg-secondary" aria-label="Move up">
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button onClick={() => move(index, 1)} className="focus-ring rounded p-1 hover:bg-secondary" aria-label="Move down">
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => sync(selectedIds.filter((id) => id !== doc.id))}
                        className="focus-ring rounded p-1 text-destructive hover:bg-destructive/10"
                        aria-label="Remove"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Cover sheet preview */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cover Sheet Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-md border">
                <div className="bg-[#0F172A] px-5 py-4 text-white">
                  <div className="text-lg font-bold">DOCvault</div>
                  <div className="text-xs text-white/70">CLEARANCE DOCUMENT BUNDLE</div>
                </div>
                <div className="space-y-1.5 bg-white p-5 text-[11px] text-slate-800">
                  {[
                    ["Student Name", profile?.fullName || "—"],
                    ["Matric Number", profile?.matricNo || "—"],
                    ["University", profile?.university || "—"],
                    ["Department", profile?.department || "—"],
                    ["Documents", `${selectedDocs.length} file${selectedDocs.length === 1 ? "" : "s"}`],
                    ["Date Generated", formatDate(new Date().toISOString())],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3 border-b border-slate-100 pb-1">
                      <span className="font-semibold uppercase text-slate-400">{k}</span>
                      <span className="truncate text-right">{v}</span>
                    </div>
                  ))}
                  <div className="mt-2 rounded bg-slate-50 px-2 py-1.5 text-[10px] font-semibold text-blue-700">
                    INDEX OF DOCUMENTS · PAGE
                  </div>
                  {selectedDocs.slice(0, 6).map((doc, i) => (
                    <div key={doc.id} className="flex justify-between gap-2 text-[10px]">
                      <span className="truncate">
                        {i + 1}. {doc.title}
                      </span>
                      <span className="text-slate-400">{i + 2}</span>
                    </div>
                  ))}
                  {selectedDocs.length > 6 && (
                    <div className="text-[10px] text-slate-400">+ {selectedDocs.length - 6} more…</div>
                  )}
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                The compiled PDF contains this cover sheet followed by every document as a clean
                page with its title header.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Previously Generated Bundles</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              No bundles generated yet. Your compiled bundles will be listed here.
            </p>
          ) : (
            <ul className="divide-y">
              {history.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent text-primary">
                      <FileDown className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-medium">{b.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {b.items.length} documents · generated {formatDateTime(b.createdAt)}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      // Reload the selection so the user can recompile instantly.
                      const ids = b.items.map((i) => i.docId).filter((id) => docs.some((d) => d.id === id));
                      sync(ids);
                      setBundleName(b.name);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                      setNotice(`Loaded "${b.name}" — press Compile to regenerate the PDF.`);
                    }}
                  >
                    Load & regenerate
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <Separator className="my-4" />
          <p className="text-xs text-muted-foreground">
            Tip: “Load & regenerate” restores a past bundle&apos;s sequence so you can rebuild the PDF
            after adding newer documents.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
