"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  Crop,
  FileUp,
  Loader2,
  RefreshCw,
  Save,
  ScanLine,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import {
  analyzeLuminance,
  blobToCanvas,
  canvasToBlob,
  defaultCropPoints,
  enhanceCanvas,
  scaleCanvas,
  warpPerspective,
} from "@/lib/image-engine";
import type { Category, CropPoint, DocRecord, EnhanceOptions, Level, OcrTagSuggestion, Semester, SuggestionState } from "@/lib/types";
import { DEFAULT_ENHANCE, PHYSICAL_LOCATION_PRESETS } from "@/lib/types";
import { CATEGORIES, SEMESTERS } from "@/lib/types";
import { CATEGORY_META, LEVEL_META, SEMESTER_META } from "@/lib/constants";
import { computeContentHash, deriveSaveStamp, findDuplicateCandidates, STATE_LABELS } from "@/lib/classification";
import { runOcrAndTag } from "@/lib/ocr";
import { useVault } from "@/lib/vault-context";
import { cn } from "@/lib/utils";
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

type Step = "capture" | "edit" | "meta" | "done";

/* ------------------------------------------------------------------ */
/* Capture step                                                        */
/* ------------------------------------------------------------------ */

function CaptureStep({
  onCaptured,
}: {
  onCaptured: (canvas: HTMLCanvasElement, source: "camera" | "upload") => void;
}) {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [cameraOn, setCameraOn] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [dragOver, setDragOver] = React.useState(false);

  React.useEffect(() => {
    let stream: MediaStream | null = null;
    let alive = true;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (!alive) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
          setCameraOn(true);
        }
      } catch {
        if (alive) setCameraError("Camera unavailable — upload a photo instead.");
      }
    })();
    return () => {
      alive = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const captureFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    onCaptured(canvas, "camera");
  };

  const loadFile = async (file: File | undefined | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    try {
      const canvas = await blobToCanvas(file);
      onCaptured(canvas, "upload");
    } catch {
      setCameraError("Could not read that image. Try another photo.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Live camera */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Camera className="h-4 w-4 text-primary" />
              Camera Capture
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="relative aspect-[4/3] overflow-hidden rounded-md border bg-slate-950">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {/* Capture guide */}
              <div className="pointer-events-none absolute inset-6 rounded-md border-2 border-dashed border-white/50" />
              <div className="pointer-events-none absolute bottom-3 left-3 rounded bg-black/55 px-2 py-1 text-[11px] text-white">
                Fill the frame · avoid glare · hold steady
              </div>
              {!cameraOn && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/80">
                  <Camera className="h-8 w-8" />
                  <span className="text-xs">{cameraError ?? "Starting camera…"}</span>
                </div>
              )}
            </div>
            <Button className="w-full" size="lg" disabled={!cameraOn} onClick={captureFrame}>
              <ScanLine className="h-4 w-4" />
              Capture Document
            </Button>
          </CardContent>
        </Card>

        {/* Upload */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileUp className="h-4 w-4 text-primary" />
              Upload Photo
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                void loadFile(e.dataTransfer.files?.[0]);
              }}
              className={cn(
                "flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed text-center transition-colors",
                dragOver ? "border-primary bg-accent" : "border-border bg-secondary/40 hover:bg-accent/50"
              )}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary">
                <FileUp className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-medium">Tap to upload or drag a photo here</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Crumpled receipts, faded result slips, low-light photos — all welcome.
                </div>
              </div>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => void loadFile(e.target.files?.[0])}
              />
            </label>
            {cameraError && (
              <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {cameraError}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Crop + enhance step                                                 */
/* ------------------------------------------------------------------ */

function CropEnhanceStep({
  source,
  cropPoints,
  setCropPoints,
  enhance,
  setEnhance,
  onConfirm,
  onRetake,
}: {
  source: HTMLCanvasElement;
  cropPoints: CropPoint[];
  setCropPoints: (p: CropPoint[]) => void;
  enhance: EnhanceOptions;
  setEnhance: (e: EnhanceOptions) => void;
  onConfirm: () => void;
  onRetake: () => void;
}) {
  const [preview, setPreview] = React.useState<{ originalUrl: string; cleanedUrl: string } | null>(null);
  const [working, setWorking] = React.useState(false);
  const dragIndex = React.useRef<number | null>(null);
  const imgWrapRef = React.useRef<HTMLDivElement | null>(null);

  const lum = React.useMemo(() => analyzeLuminance(source), [source]);

  // Recompute previews whenever crop or enhance settings change.
  React.useEffect(() => {
    let alive = true;
    setWorking(true);
    const t = window.setTimeout(() => {
      try {
        const warped = warpPerspective(source, cropPoints);
        const cleaned = enhanceCanvas(warped, enhance);
        const originalUrl = scaleCanvas(source, 640).toDataURL("image/jpeg", 0.8);
        const cleanedUrl = scaleCanvas(cleaned, 640).toDataURL("image/jpeg", 0.82);
        if (alive) setPreview({ originalUrl, cleanedUrl });
      } catch {
        if (alive) setPreview(null);
      } finally {
        if (alive) setWorking(false);
      }
    }, 120);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [source, cropPoints, enhance]);

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragIndex.current === null || !imgWrapRef.current) return;
    const rect = imgWrapRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * source.width;
    const y = ((e.clientY - rect.top) / rect.height) * source.height;
    const clamped: CropPoint = {
      x: Math.min(Math.max(x, 0), source.width - 1),
      y: Math.min(Math.max(y, 0), source.height - 1),
    };
    const next = cropPoints.map((p, i) => (i === dragIndex.current ? clamped : p));
    setCropPoints(next);
  };

  const endDrag = () => {
    dragIndex.current = null;
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
      {/* Crop editor */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Crop className="h-4 w-4 text-primary" />
              Step 2 · Crop to Document
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCropPoints(defaultCropPoints(source.width, source.height))}
            >
              <Wand2 className="h-3.5 w-3.5" /> Auto edges
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {lum.dark && (
              <Badge variant="warning">
                <AlertTriangle className="h-3 w-3" /> Low light detected — enhance will compensate
              </Badge>
            )}
            {lum.glare && (
              <Badge variant="warning">
                <AlertTriangle className="h-3 w-3" /> Glare detected — tilt the document
              </Badge>
            )}
            {!lum.dark && !lum.glare && <Badge variant="success">✓ Capture conditions look good</Badge>}
          </div>

          <div
            ref={imgWrapRef}
            className="relative select-none rounded-md border bg-slate-900"
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerLeave={endDrag}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={source.toDataURL("image/jpeg", 0.7)}
              alt="Document being cropped"
              className="pointer-events-none h-auto w-full"
              draggable={false}
            />
            {/* Quad overlay */}
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${source.width} ${source.height}`}>
              <polygon
                points={cropPoints.map((p) => `${p.x},${p.y}`).join(" ")}
                fill="rgba(37,99,235,0.18)"
                stroke="#2563EB"
                strokeWidth={Math.max(3, source.width / 320)}
              />
            </svg>
            {cropPoints.map((p, i) => (
              <button
                key={i}
                aria-label={`Crop corner ${i + 1}`}
                className="absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-white bg-primary shadow-lg active:cursor-grabbing"
                style={{
                  left: `${(p.x / source.width) * 100}%`,
                  top: `${(p.y / source.height) * 100}%`,
                }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  dragIndex.current = i;
                }}
              />
            ))}
            <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/55 px-2 py-1 text-[10px] text-white">
              Drag the blue corners onto the paper edges
            </div>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={onRetake}>
              <RefreshCw className="h-4 w-4" /> Retake
            </Button>
            <Button className="flex-1" onClick={onConfirm} disabled={working}>
              Next: Confirm details <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Enhance controls + live preview */}
      <div className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Enhancement</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="secondary"
                onClick={() => setEnhance(DEFAULT_ENHANCE)}
              >
                <Sparkles className="h-4 w-4" /> Auto-Enhance
              </Button>
              <div className="flex items-center justify-between rounded-md border px-3 py-2">
                <span className="text-sm">B&W mode</span>
                <Switch
                  checked={enhance.grayscale}
                  onCheckedChange={(v) => setEnhance({ ...enhance, grayscale: v })}
                />
              </div>
            </div>

            {(
              [
                ["brightness", "Brightness", -100, 100, 1],
                ["contrast", "Contrast", 0.5, 2, 0.05],
                ["sharpen", "Sharpen", 0, 1, 0.05],
              ] as const
            ).map(([key, label, min, max, step]) => (
              <div key={key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <Label>{label}</Label>
                  <span className="text-muted-foreground">
                    {key === "contrast" ? enhance[key].toFixed(2) : enhance[key]}
                  </span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={enhance[key]}
                  onChange={(e) => setEnhance({ ...enhance, [key]: Number(e.target.value) })}
                  className="w-full accent-[hsl(var(--primary))]"
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span>Side-by-Side Preview</span>
              {working && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="mb-1.5 text-xs font-medium text-muted-foreground">ORIGINAL</div>
                <div className="aspect-[3/4] overflow-hidden rounded-md border bg-secondary">
                  {preview && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={preview.originalUrl} alt="Original capture" className="h-full w-full object-cover" />
                  )}
                </div>
              </div>
              <div>
                <div className="mb-1.5 text-xs font-medium text-primary">CLEANED ✨</div>
                <div className="aspect-[3/4] overflow-hidden rounded-md border border-primary/40 bg-secondary">
                  {preview && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={preview.cleanedUrl} alt="Cleaned document" className="h-full w-full object-cover" />
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main studio                                                        */
/* ------------------------------------------------------------------ */

export function ScanStudio() {
  const router = useRouter();
  const { addDocument, profile, logEvent, docs: vaultDocs, levels: programLevels } = useVault();

  const [step, setStep] = React.useState<Step>("capture");
  const [source, setSource] = React.useState<HTMLCanvasElement | null>(null);
  const [cropPoints, setCropPoints] = React.useState<CropPoint[]>([]);
  const [enhance, setEnhance] = React.useState<EnhanceOptions>(DEFAULT_ENHANCE);
  const [suggestion, setSuggestion] = React.useState<OcrTagSuggestion | null>(null);
  const [ocrText, setOcrText] = React.useState("");
  const [ocrBusy, setOcrBusy] = React.useState(false);
  const [ocrFallback, setOcrFallback] = React.useState(false);
  const [suggestionState, setSuggestionState] = React.useState<SuggestionState | null>(null);
  const [ocrConfidence, setOcrConfidence] = React.useState<number | null>(null);
  const [userEdited, setUserEdited] = React.useState(false);
  const [dupWarning, setDupWarning] = React.useState<DocRecord[]>([]);
  const [dupAcknowledged, setDupAcknowledged] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [savedId, setSavedId] = React.useState<string | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => () => abortRef.current?.abort(), []);

  const cleanedPreviewUrl = React.useMemo(() => {
    if (!source || step !== "meta") return "";
    try {
      const warped = warpPerspective(source, cropPoints);
      return scaleCanvas(enhanceCanvas(warped, enhance), 720).toDataURL("image/jpeg", 0.82);
    } catch {
      return "";
    }
  }, [source, cropPoints, enhance, step]);

  const [form, setForm] = React.useState({
    title: "",
    level: "" as Level | "",
    semester: "" as Semester | "",
    category: "" as Category | "",
    session: "",
    matricNo: "",
    amountRef: "",
    physicalLocation: "",
    tags: "",
  });

  /** Any user edit marks the classification as manually confirmed. */
  const patchForm = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setUserEdited(true);
    setDupAcknowledged(false);
  };

  // Programme-scoped level options; an AI-suggested level outside the
  // programme stays selectable so nothing is silently dropped.
  const levelOptions = React.useMemo(
    () => (form.level && !programLevels.includes(form.level) ? [...programLevels, form.level] : programLevels),
    [programLevels, form.level]
  );

  const onCaptured = (canvas: HTMLCanvasElement, _source: "camera" | "upload") => {
    setSource(canvas);
    setCropPoints(defaultCropPoints(canvas.width, canvas.height));
    setEnhance(DEFAULT_ENHANCE);
    setUserEdited(false);
    setDupAcknowledged(false);
    setDupWarning([]);
    setStep("edit");
  };

  const toMetaStep = () => {
    setStep("meta");
    setOcrBusy(true);
    setOcrFallback(false);
    setSuggestionState(null);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    (async () => {
      try {
        if (!source) return;
        const warped = warpPerspective(source, cropPoints);
        const cleaned = scaleCanvas(enhanceCanvas(warped, enhance), 1200);
        const dataUrl = cleaned.toDataURL("image/jpeg", 0.8);
        const result = await runOcrAndTag(dataUrl, { signal: controller.signal });
        if (controller.signal.aborted) return; // navigated away / retake
        setOcrText(result.text);
        setOcrFallback(result.fallback);
        setSuggestionState(result.state);
        setOcrConfidence(result.suggestion.confidence);
        const s = result.suggestion;
        setSuggestion(s);
        if (result.state === "manual") {
          // Never silently guess level/semester/category — the user decides.
          // Physical location is user knowledge: preserved across pre-fills.
          setForm((f) => ({
            ...f,
            title: "",
            level: "",
            semester: "",
            category: "",
            session: "",
            matricNo: profile?.matricNo ?? "",
            amountRef: "",
            tags: "",
          }));
        } else {
          setForm((f) => ({
            ...f,
            title: s.title,
            level: s.level,
            semester: s.semester,
            category: s.category,
            session: s.session ?? "",
            matricNo: s.matric_no ?? profile?.matricNo ?? "",
            amountRef: s.amount_or_ref ?? "",
            tags: s.tags.join(", "),
          }));
        }
      } catch {
        if (!controller.signal.aborted) {
          setOcrFallback(true);
          setSuggestionState("manual");
        }
      } finally {
        if (!controller.signal.aborted) setOcrBusy(false);
      }
    })();
  };

  const save = async () => {
    if (!source) return;
    setSaving(true);
    setSaveError(null);
    try {
      const warped = warpPerspective(source, cropPoints);
      const cleanedCanvas = enhanceCanvas(warped, enhance);
      const originalBlob = await canvasToBlob(scaleCanvas(source, 1600), 0.75);
      const cleanedBlob = await canvasToBlob(cleanedCanvas, 0.82);

      // Unresolved fields fall into explicit "General" buckets flagged for
      // review — never a silent wrong level.
      const level = (form.level || "general") as Level;
      const semester = (form.semester || "general") as Semester;
      const category = (form.category || "general") as Category;
      const amountRef = form.amountRef.trim() || suggestion?.amount_or_ref || null;
      const stamp = deriveSaveStamp(suggestionState, ocrFallback, userEdited);
      const title = form.title.trim() || "Untitled Document";
      const contentHash = await computeContentHash({
        title,
        category,
        session: form.session.trim() || null,
        matricNo: form.matricNo.trim() || null,
        amountRef,
      });

      // Duplicate guard — warn once, allow override ("Save anyway").
      const duplicates = findDuplicateCandidates(vaultDocs, {
        contentHash,
        title,
        category,
        session: form.session.trim() || null,
        matricNo: form.matricNo.trim() || null,
        amountRef,
      });
      if (duplicates.length > 0 && !dupAcknowledged) {
        setDupWarning(duplicates);
        setSaving(false);
        return;
      }

      const doc = await addDocument({
        title,
        level,
        semester,
        category,
        session: form.session.trim() || null,
        matricNo: form.matricNo.trim() || null,
        tags: form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 8),
        ocrText,
        issuedOn: suggestion?.doc_date ?? null,
        source: "camera",
        original: originalBlob,
        cleaned: cleanedBlob,
        ocrConfidence,
        metadataSource: stamp.metadataSource,
        needsReview: stamp.needsReview,
        amountRef,
        contentHash,
        physicalLocation: form.physicalLocation.trim() || null,
      });
      setSavedId(doc.id);
      setStep("done");
      void logEvent("scan_saved", {
        level: doc.level,
        category: doc.category,
        ocrFallback,
        metadata_source: stamp.metadataSource,
        needs_review: stamp.needsReview,
      });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not save the document. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    abortRef.current?.abort();
    setStep("capture");
    setSource(null);
    setSuggestion(null);
    setOcrText("");
    setSavedId(null);
    setSaveError(null);
    setSuggestionState(null);
    setOcrConfidence(null);
    setUserEdited(false);
    setDupWarning([]);
    setDupAcknowledged(false);
  };

  /* ---------------- render ---------------- */

  if (step === "capture") {
    return (
      <div className="space-y-5">
        <StepHeader step={1} title="Capture the Document" subtitle="Snap with the camera or upload a photo. Originals are always preserved." />
        <CaptureStep onCaptured={onCaptured} />
      </div>
    );
  }

  if (step === "edit" && source) {
    return (
      <div className="space-y-5">
        <StepHeader step={2} title="Crop & Clean" subtitle="Drag the corners onto the paper, then tune the enhancement." />
        <CropEnhanceStep
          source={source}
          cropPoints={cropPoints}
          setCropPoints={setCropPoints}
          enhance={enhance}
          setEnhance={setEnhance}
          onConfirm={toMetaStep}
          onRetake={reset}
        />
      </div>
    );
  }

  if (step === "meta") {
    return (
      <div className="space-y-5">
        <StepHeader step={3} title="Confirm & File" subtitle="Auto-extracted details — fix anything, then save to your vault." />
        <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                {ocrBusy ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Sparkles className="h-4 w-4 text-primary" />}
                {ocrBusy ? "Reading your document…" : "Auto-detected details"}
                {!ocrBusy && suggestionState && (
                  <Badge variant={suggestionState === "auto" ? "success" : suggestionState === "review" ? "warning" : "outline"}>
                    {STATE_LABELS[suggestionState].label}
                  </Badge>
                )}
                {ocrFallback && !ocrBusy && <Badge variant="warning">Manual / regex mode</Badge>}
              </CardTitle>
              {!ocrBusy && suggestionState && (
                <p className="mt-1.5 text-xs text-muted-foreground">{STATE_LABELS[suggestionState].hint}</p>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {dupWarning.length > 0 && (
                <div className="rounded-md border border-amber-400/60 bg-amber-100/60 p-3 text-sm dark:bg-amber-500/10">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
                    <div>
                      <p className="font-medium text-amber-900 dark:text-amber-200">
                        Possible duplicate — a similar document is already in your vault
                      </p>
                      <ul className="mt-1 list-inside list-disc text-xs text-amber-900/80 dark:text-amber-200/80">
                        {dupWarning.slice(0, 3).map((d) => (
                          <li key={d.id}>
                            <Link href={`/document/${d.id}`} className="underline underline-offset-2">
                              {d.title}
                            </Link>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => setDupAcknowledged(true)}>
                          Save anyway
                        </Button>
                        {dupWarning[0] && (
                          <Button size="sm" variant="ghost" onClick={() => router.push(`/document/${dupWarning[0].id}`)}>
                            Open existing
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="title">Document title</Label>
                <Input
                  id="title"
                  value={form.title}
                  onChange={(e) => patchForm({ title: e.target.value })}
                  placeholder={suggestionState === "manual" && !ocrBusy ? "e.g. 2021/2022 School Fees Receipt" : "e.g. CSC 211 Result Slip (200L)"}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Level</Label>
                  <select
                    value={form.level}
                    onChange={(e) => patchForm({ level: e.target.value as Level })}
                    className={cn(
                      "focus-ring h-10 w-full rounded-md border border-border/60 bg-secondary/25 px-3 text-sm",
                      suggestionState === "review" && !userEdited && form.level ? "ring-2 ring-amber-400/70" : ""
                    )}
                  >
                    <option value="">— Unresolved —</option>
                    {levelOptions.map((l) => (
                      <option key={l} value={l}>
                        {LEVEL_META[l]?.label ?? l}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Semester</Label>
                  <select
                    value={form.semester}
                    onChange={(e) => patchForm({ semester: e.target.value as Semester })}
                    className={cn(
                      "focus-ring h-10 w-full rounded-md border border-border/60 bg-secondary/25 px-3 text-sm",
                      suggestionState === "review" && !userEdited && form.semester ? "ring-2 ring-amber-400/70" : ""
                    )}
                  >
                    <option value="">— Unresolved —</option>
                    {SEMESTERS.map((s) => (
                      <option key={s} value={s}>
                        {SEMESTER_META[s].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <select
                    value={form.category}
                    onChange={(e) => patchForm({ category: e.target.value as Category })}
                    className={cn(
                      "focus-ring h-10 w-full rounded-md border border-border/60 bg-secondary/25 px-3 text-sm",
                      suggestionState === "review" && !userEdited && form.category ? "ring-2 ring-amber-400/70" : ""
                    )}
                  >
                    <option value="">— Unresolved —</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_META[c].emoji} {CATEGORY_META[c].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="session">Academic session</Label>
                  <Input
                    id="session"
                    value={form.session}
                    onChange={(e) => patchForm({ session: e.target.value })}
                    placeholder="2023/2024"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="matric">Matric number</Label>
                  <Input
                    id="matric"
                    value={form.matricNo}
                    onChange={(e) => patchForm({ matricNo: e.target.value })}
                    placeholder="19/0401/025"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="amount">Amount / Reference no.</Label>
                  <Input
                    id="amount"
                    value={form.amountRef}
                    onChange={(e) => patchForm({ amountRef: e.target.value })}
                    placeholder="₦45,000 or RCP-2210-77"
                  />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label htmlFor="tags">Tags (comma separated)</Label>
                  <Input
                    id="tags"
                    value={form.tags}
                    onChange={(e) => patchForm({ tags: e.target.value })}
                    placeholder="CSC 211, result, 2021/2022"
                  />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label htmlFor="hardcopy">Hardcopy / physical location (optional)</Label>
                  <Input
                    id="hardcopy"
                    value={form.physicalLocation}
                    onChange={(e) => patchForm({ physicalLocation: e.target.value })}
                    placeholder="e.g. Blue Flat File — Top Drawer"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {PHYSICAL_LOCATION_PRESETS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => patchForm({ physicalLocation: p })}
                        className={cn(
                          "focus-ring rounded-full border px-2.5 py-1 text-xs transition-colors",
                          form.physicalLocation === p
                            ? "border-primary/60 bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:bg-secondary hover:text-foreground"
                        )}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Where is the paper original kept? Helps you find it — and powers the Recovery Sheet.
                  </p>
                </div>
              </div>

              {ocrText && (
                <>
                  <Separator />
                  <div className="space-y-1.5">
                    <Label>Extracted text (searchable)</Label>
                    <Textarea
                      value={ocrText}
                      onChange={(e) => setOcrText(e.target.value)}
                      rows={4}
                      className="text-xs"
                    />
                  </div>
                </>
              )}

              {saveError && (
                <div className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-sm text-destructive">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {saveError}
                </div>
              )}

              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep("edit")}>
                  Back to crop
                </Button>
                <Button className="flex-1" onClick={() => void save()} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save both copies to Vault
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cleaned Copy Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-md border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cleanedPreviewUrl} alt="Cleaned preview" className="w-full" />
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Both the original photo and this cleaned copy are stored. OCR text makes the
                document searchable by content — try &quot;45,000&quot; or a course code.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Done
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-md animate-scale-in">
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <Check className="h-7 w-7" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Vaulted! 🎉</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Both copies saved · filed under {LEVEL_META[(form.level || "general") as Level]?.label ?? (form.level || "General")} →{" "}
              {CATEGORY_META[(form.category || "general") as Category]?.label ?? (form.category || "General Files")}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2">
            {savedId && (
              <Button asChild>
                <Link href={`/document/${savedId}`}>
                  View document <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            )}
            <Button variant="outline" onClick={reset}>
              <ScanLine className="h-4 w-4" /> Scan another
            </Button>
            <Button variant="ghost" onClick={() => router.push("/dashboard")}>
              Back to dashboard
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StepHeader({ step, title, subtitle }: { step: number; title: string; subtitle: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
        {step}
      </div>
      <div>
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );
}
