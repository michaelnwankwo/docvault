import Link from "next/link";
import {
  ArrowRight,
  FileCheck2,
  FolderTree,
  Lock,
  ScanLine,
  Sparkles,
} from "lucide-react";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";

const FEATURES = [
  {
    icon: ScanLine,
    title: "Snap → Clean Copy",
    body: "Phone photos of crumpled receipts and faded result slips become crisp, readable, auto-tagged archives — original copy always preserved.",
  },
  {
    icon: FolderTree,
    title: "Structured by Level",
    body: "100L to 700L — scoped to your programme length — semester by semester, category by category. Your academic life organized the way clearance officers expect it.",
  },
  {
    icon: FileCheck2,
    title: "Clearance Bundles",
    body: "One tap compiles selected documents into a single official PDF with a generated cover sheet and index. Clearance week, solved.",
  },
  {
    icon: Lock,
    title: "Private by Design",
    body: "Owner-only access, PIN lock for shared phones, signed links, and full export/delete rights. NDPR-conscious from day one.",
  },
];

const PREVIEW_LEVELS = [
  { label: "General", docs: 3, ready: true },
  { label: "100L", docs: 5, ready: true },
  { label: "200L", docs: 5, ready: true },
  { label: "300L", docs: 4, ready: false },
  { label: "400L", docs: 5, ready: true },
  { label: "500L", docs: 2, ready: false },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 lg:px-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight">{APP_NAME}</div>
            <div className="text-[11px] text-muted-foreground">Student Document Vault</div>
          </div>
        </div>
        <Link
          href="/login"
          className="focus-ring inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90"
        >
          Enter Vault
          <ArrowRight className="h-4 w-4" />
        </Link>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-10 lg:grid-cols-2 lg:items-center lg:px-8 lg:pt-16">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
            <Sparkles className="h-3.5 w-3.5" />
            Built for Nigerian university students
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight text-foreground lg:text-5xl">
            Your Academic Life,{" "}
            <span className="text-primary">Structured by Level.</span>
            <br />
            Built for Clearance Week.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Thermal receipts fade. Files get soaked. Phones get lost. {APP_NAME} turns every result
            slip, fee receipt and clearance form into a clean, searchable, level-organized digital
            archive — and compiles your clearance bundle in one tap.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className="focus-ring inline-flex items-center gap-2 rounded-md bg-primary px-6 py-3 text-base font-medium text-primary-foreground shadow hover:bg-primary/90"
            >
              Enter Vault / Sign In
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login?demo=1"
              className="focus-ring inline-flex items-center gap-2 rounded-md border bg-card px-6 py-3 text-base font-medium shadow-sm hover:bg-accent"
            >
              ⚡ One-Click Demo Mode
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Zero configuration · Works on low bandwidth · 25 realistic demo documents included
          </p>
        </div>

        {/* Live preview card */}
        <div className="relative">
          <div className="absolute -inset-3 rounded-2xl bg-gradient-to-br from-primary/10 via-transparent to-accent" />
          <div className="relative rounded-xl border border-border/60 bg-card/70 p-5 shadow-xl backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground">ARCHIVE COMPLETENESS</div>
                <div className="mt-1 text-2xl font-bold tabular-nums">78% Clearance Ready</div>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent text-primary">
                <FileCheck2 className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div className="h-full w-[78%] rounded-full bg-primary" />
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2">
              {PREVIEW_LEVELS.map((lvl) => (
                <div
                  key={lvl.label}
                  className={`rounded-lg border p-2.5 text-center ${
                    lvl.ready ? "border-primary/30 bg-accent/60" : "bg-secondary/40"
                  }`}
                >
                  <div className="text-xs font-semibold">{lvl.label}</div>
                  <div className="mt-0.5 text-[10px] text-muted-foreground">{lvl.docs} docs</div>
                  <div
                    className={`mt-1 text-[9px] font-medium ${
                      lvl.ready ? "text-emerald-600" : "text-amber-600"
                    }`}
                  >
                    {lvl.ready ? "✓ ready" : "incomplete"}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-lg border bg-secondary/40 px-3 py-2">
              <ScanLine className="h-4 w-4 text-primary" />
              <div className="text-xs">
                <span className="font-medium">CSC 211 Result Slip</span>
                <span className="text-muted-foreground"> · auto-filed under 200L → Results</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 pb-20 lg:px-8">
        <h2 className="text-center text-2xl font-bold tracking-tight lg:text-3xl">
          Everything a paper file wishes it could be
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
          Purpose-built for low-light cameras, fading thermal receipts, and the one week your future
          depends on a document.
        </p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="surface-card p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-primary">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row lg:px-8">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <span>
              {APP_NAME} · {APP_TAGLINE}
            </span>
          </div>
          <span>Privacy-first · Built for Nigerian campuses · {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}
