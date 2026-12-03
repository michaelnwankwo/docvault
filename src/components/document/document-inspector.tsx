"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  FileDown,
  Loader2,
  PackagePlus,
  Pencil,
  Save,
  ScanLine,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useVault } from "@/lib/vault-context";
import { getBackend } from "@/lib/data/storage";
import { PHYSICAL_LOCATION_PRESETS } from "@/lib/types";
import { exportSinglePdf } from "@/lib/pdf-engine";
import type { Category, Level, Semester } from "@/lib/types";
import { CATEGORIES, SEMESTERS } from "@/lib/types";
import { CATEGORY_META, LEVEL_META, SEMESTER_META } from "@/lib/constants";
import { cn, downloadBlob, formatDate, formatDateTime, levelLabel, safeFileName } from "@/lib/utils";
import { addToSelection, BUNDLE_SELECTION_KEY, loadSelection } from "@/lib/bundle-selection";
import { RecoverySheet } from "@/components/document/recovery-sheet";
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
  Switch,
  Textarea,
} from "@/components/ui";

export function DocumentInspector({ docId }: { docId: string }) {
  const router = useRouter();
  const { docs, updateDocument, deleteDocument, logEvent, levels: programLevels } = useVault();
  const doc = docs.find((d) => d.id === docId) ?? null;

  const [originalUrl, setOriginalUrl] = React.useState<string | null>(null);
  const [cleanedUrl, setCleanedUrl] = React.useState<string | null>(null);
  const [cleanedBytes, setCleanedBytes] = React.useState<Blob | null>(null);
  const [split, setSplit] = React.useState(true);
  const [zoom, setZoom] = React.useState(1);
  const [ocrOpen, setOcrOpen] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [addedToBundle, setAddedToBundle] = React.useState(false);

  const [form, setForm] = React.useState({
    title: "",
    level: "200l" as Level,
    semester: "first" as Semester,
    category: "results" as Category,
    session: "",
    matricNo: "",
    tags: "",
    physicalLocation: "",
  });

  // Programme-scoped level options (the document's own level stays selectable
  // even if the profile's programme changed after it was filed).
  const levelOptions = React.useMemo(
    () => (form.level && !programLevels.includes(form.level) ? [...programLevels, form.level] : programLevels),
    [programLevels, form.level]
  );

  React.useEffect(() => {
    if (!doc) return;
    setForm({
      title: doc.title,
      level: doc.level,
      semester: doc.semester,
      category: doc.category,
      session: doc.session ?? "",
      matricNo: doc.matricNo ?? "",
      tags: doc.tags.join(", "),
      physicalLocation: doc.physicalLocation ?? "",
    });
    setAddedToBundle(loadSelection().includes(doc.id));
  }, [doc]);

  React.useEffect(() => {
    if (!doc) return;
    let alive = true;
    const urls: string[] = [];
    (async () => {
      try {
        const backend = await getBackend();
        const [orig, clean] = await Promise.all([
          backend.getImage(doc.originalRef),
          backend.getImage(doc.cleanedRef),
        ]);
        if (!alive) return;
        urls.push(orig.url, clean.url);
        setOriginalUrl(orig.url);
        setCleanedUrl(clean.url);
        setCleanedBytes(clean.bytes);
      } catch {
        /* placeholders remain */
      }
    })();
    return () => {
      alive = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [doc]);

  if (!doc) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
        <p className="text-muted-foreground">Document not found.</p>
        <Button variant="outline" asChild>
          <Link href="/dashboard">
            <ArrowLeft className="h-4 w-4" /> Back to dashboard
          </Link>
        </Button>
      </div>
    );
  }

  const exportPdf = async () => {
    if (!cleanedBytes) return;
    setBusy("pdf");
    try {
      const metaLine = `${levelLabel(doc.level)} · ${CATEGORY_META[doc.category]?.label ?? doc.category}${
        doc.session ? ` · ${doc.session}` : ""
      }`;
      const blob = await exportSinglePdf(doc.title, metaLine, cleanedBytes);
      downloadBlob(blob, `${safeFileName(doc.title)}.pdf`);
      await logEvent("document_exported_pdf", { document: doc.id });
      setNotice("PDF exported ✅");
    } catch {
      setNotice("Export failed — try again.");
    } finally {
      setBusy(null);
    }
  };

  const addToBundle = () => {
    addToSelection(doc.id);
    setAddedToBundle(true);
    void logEvent("document_added_to_bundle", { document: doc.id });
    setNotice("Added to your clearance bundle selection 👍");
  };

  const saveMeta = async () => {
    setBusy("save");
    try {
      await updateDocument(doc.id, {
        title: form.title.trim() || doc.title,
        level: form.level,
        semester: form.semester,
        category: form.category,
        session: form.session.trim() || null,
        matricNo: form.matricNo.trim() || null,
        physicalLocation: form.physicalLocation.trim() || null,
        tags: form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 8),
        // User edit = manual confirmation — clears the review flag.
        metadataSource: "manual",
        needsReview: false,
      });
      setEditing(false);
      setNotice("Details updated ✅");
    } catch {
      setNotice("Update failed — try again.");
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete "${doc.title}" permanently? This cannot be undone.`)) return;
    setBusy("delete");
    try {
      await deleteDocument(doc.id);
      router.push("/dashboard");
    } catch {
      setNotice("Delete failed — try again.");
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href={`/vault/${doc.level}`}
            className="focus-ring inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to {LEVEL_META[doc.level]?.label ?? doc.level}
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">{doc.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{CATEGORY_META[doc.category]?.emoji ?? "📄"} {CATEGORY_META[doc.category]?.label ?? doc.category}</Badge>
            <Badge variant="outline">{LEVEL_META[doc.level]?.label ?? doc.level}</Badge>
            <Badge variant="outline">{SEMESTER_META[doc.semester]?.label ?? doc.semester}</Badge>
            {doc.session && <Badge variant="outline">{doc.session}</Badge>}
            {doc.verified && <Badge variant="success">✓ Verified</Badge>}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Archived {formatDateTime(doc.createdAt)} · {doc.source === "seed" ? "demo record" : doc.source === "camera" ? "captured in Scan Studio" : "uploaded"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void exportPdf()} disabled={busy === "pdf" || !cleanedBytes}>
            {busy === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            Export PDF
          </Button>
          <Button variant="outline" onClick={addToBundle} disabled={addedToBundle}>
            {addedToBundle ? <Check className="h-4 w-4" /> : <PackagePlus className="h-4 w-4" />}
            {addedToBundle ? "In bundle" : "Add to bundle"}
          </Button>
          <Button variant="destructive" onClick={() => void remove()} disabled={busy === "delete"}>
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>

      {notice && (
        <div className="rounded-md border border-primary/30 bg-accent px-4 py-2.5 text-sm">
          {notice}
        </div>
      )}

      {doc.needsReview && (
        <div className="flex items-start gap-2 rounded-md border border-amber-400/50 bg-amber-100/50 px-4 py-2.5 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Needs review</strong> — this document was filed with unverified metadata
            {doc.metadataSource !== "manual" ? ` (suggested by ${doc.metadataSource === "ai" ? "AI" : "regex extraction"})` : ""}.
            Check the level, semester and category below, then edit & save to clear this flag.
          </span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Viewer */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base">Document Viewer</CardTitle>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <span className={cn(!split ? "font-semibold text-primary" : "text-muted-foreground")}>Original</span>
                  <Switch checked={split} onCheckedChange={setSplit} />
                  <span className={cn(split ? "font-semibold text-primary" : "text-muted-foreground")}>Cleaned</span>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))}>
                    <ZoomOut className="h-3.5 w-3.5" />
                  </Button>
                  <span className="w-12 text-center text-xs text-muted-foreground">{Math.round(zoom * 100)}%</span>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setZoom((z) => Math.min(2.4, z + 0.2))}>
                    <ZoomIn className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="max-h-[640px] overflow-auto rounded-md border bg-secondary/40 p-2">
              <div className={cn("mx-auto space-y-2", split ? "" : "")} style={{ maxWidth: `${Math.round(100 * zoom)}%` }}>
                {split ? (
                  cleanedUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cleanedUrl} alt="Cleaned copy" className="mx-auto rounded shadow-sm" />
                  ) : (
                    <Placeholder />
                  )
                ) : originalUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={originalUrl} alt="Original capture" className="mx-auto rounded shadow-sm" />
                ) : (
                  <Placeholder />
                )}
              </div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Both copies are preserved: the exact original photo + the cleaned, readable version.
            </p>
          </CardContent>
        </Card>

        {/* Side panel */}
        <div className="space-y-5">
          {/* OCR drawer */}
          <Card>
            <CardHeader>
              <button
                onClick={() => setOcrOpen((v) => !v)}
                className="focus-ring flex w-full items-center justify-between text-left"
              >
                <CardTitle className="text-base">Extracted Text (OCR)</CardTitle>
                <Badge variant="secondary">{ocrOpen ? "Hide" : "Show"}</Badge>
              </button>
            </CardHeader>
            {ocrOpen && (
              <CardContent>
                {doc.ocrText ? (
                  <Textarea
                    readOnly
                    value={doc.ocrText}
                    rows={7}
                    className="text-xs leading-relaxed"
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">No text was extracted from this document.</p>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  Searchable by content — try the dashboard search bar.
                </p>
              </CardContent>
            )}
          </Card>

          {/* Metadata */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Document Details</CardTitle>
                {!editing && (
                  <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {editing ? (
                <>
                  <div className="space-y-1.5">
                    <Label>Title</Label>
                    <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                      <Label>Level</Label>
                      <select
                        value={form.level}
                        onChange={(e) => setForm({ ...form, level: e.target.value as Level })}
                        className="focus-ring h-9 w-full rounded-md border border-border/60 bg-secondary/25 px-2 text-sm"
                      >
                        {levelOptions.map((l) => (
                          <option key={l} value={l}>{LEVEL_META[l]?.label ?? l}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Semester</Label>
                      <select
                        value={form.semester}
                        onChange={(e) => setForm({ ...form, semester: e.target.value as Semester })}
                        className="focus-ring h-9 w-full rounded-md border border-border/60 bg-secondary/25 px-2 text-sm"
                      >
                        {SEMESTERS.map((s) => (
                          <option key={s} value={s}>{SEMESTER_META[s].label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Category</Label>
                      <select
                        value={form.category}
                        onChange={(e) => setForm({ ...form, category: e.target.value as Category })}
                        className="focus-ring h-9 w-full rounded-md border border-border/60 bg-secondary/25 px-2 text-sm"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>{CATEGORY_META[c].label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Session</Label>
                      <Input value={form.session} onChange={(e) => setForm({ ...form, session: e.target.value })} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tags</Label>
                    <Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Hardcopy / physical location</Label>
                    <Input
                      value={form.physicalLocation}
                      onChange={(e) => setForm({ ...form, physicalLocation: e.target.value })}
                      placeholder="e.g. Blue Flat File — Top Drawer"
                      list="physical-location-presets"
                    />
                    <datalist id="physical-location-presets">
                      {PHYSICAL_LOCATION_PRESETS.map((p) => (
                        <option key={p} value={p} />
                      ))}
                    </datalist>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
                    <Button className="flex-1" onClick={() => void saveMeta()} disabled={busy === "save"}>
                      {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Save changes
                    </Button>
                  </div>
                </>
              ) : (
                <dl className="space-y-2.5 text-sm">
                  {[
                    ["Title", doc.title],
                    ["Level", LEVEL_META[doc.level]?.label ?? doc.level],
                    ["Semester", SEMESTER_META[doc.semester]?.label ?? doc.semester],
                    ["Category", CATEGORY_META[doc.category]?.label ?? doc.category],
                    ["Session", doc.session ?? "—"],
                    ["Matric No", doc.matricNo ?? "—"],
                    ["Issued", formatDate(doc.issuedOn)],
                    ["Amount / Ref", doc.amountRef ?? "—"],
                    ["Hardcopy location", doc.physicalLocation ?? "—"],
                    ["Filed by", doc.metadataSource === "ai" ? "AI suggestion" : doc.metadataSource === "regex" ? "Regex extraction" : "Manual entry"],
                    ["Tags", doc.tags.length ? doc.tags.join(", ") : "—"],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{k}</dt>
                      <dd className="min-w-0 break-words text-right font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <Separator />
              <Button variant="outline" className="w-full" asChild>
                <Link href="/bundles">
                  <PackagePlus className="h-4 w-4" />
                  Open Clearance Bundle Builder
                </Link>
              </Button>
              <Button variant="ghost" className="w-full text-muted-foreground" asChild>
                <Link href="/scan">
                  <ScanLine className="h-4 w-4" />
                  Scan another document
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <RecoverySheet doc={doc} />
    </div>
  );
}

function Placeholder() {
  return (
    <div className="flex h-64 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
      Loading document…
    </div>
  );
}
