"use client";

/**
 * Live interactive mini-UI cards for the /pitch deck.
 * These render scaled-down, interactive pieces of the real DOCvault interface
 * (same tokens, same seeded demo identity) so the deck needs zero image assets.
 */

import * as React from "react";
import { CATEGORY_META, LEVEL_META } from "@/lib/constants";
import { CATEGORIES, type Category, type Level } from "@/lib/types";
import { cn } from "@/lib/utils";

/* ── Animated KPI counter (respects prefers-reduced-motion) ─────────── */

export function AnimatedNumber({
  value,
  prefix = "",
  suffix = "",
  duration = 1100,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = React.useState(value);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const obs = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        obs.disconnect();
        setDisplay(0);
        const t0 = performance.now();
        const tick = (t: number) => {
          const p = Math.min(1, (t - t0) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          setDisplay(Math.round(value * eased));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 }
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, duration]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {display.toLocaleString("en-NG")}
      {suffix}
    </span>
  );
}

/* ── Live-app window frame (reads as a real product screenshot) ────── */

export function AppFrame({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_8px_24px_rgba(15,23,42,0.06)] transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(15,23,42,0.12)]">
      <div className="flex items-center gap-1.5 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-[#F87171]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" />
        <div className="ml-2 flex-1 truncate rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-center text-[10px] font-medium text-[#475569]">
          docvaultng.netlify.app{label ?? ""}
        </div>
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

/* ── 1 · Level Timeline & KPI Mini-Dashboard ────────────────────────── */

const SEED: { key: Level; docs: number; pct: number; bars: Record<Category, number> }[] = [
  { key: "100l", docs: 6, pct: 92, bars: { results: 2, fees: 2, clearance: 1, general: 1 } },
  { key: "200l", docs: 5, pct: 84, bars: { results: 2, fees: 1, clearance: 1, general: 1 } },
  { key: "300l", docs: 5, pct: 76, bars: { results: 2, fees: 1, clearance: 1, general: 1 } },
  { key: "400l", docs: 4, pct: 68, bars: { results: 1, fees: 1, clearance: 1, general: 1 } },
  { key: "500l", docs: 3, pct: 54, bars: { results: 1, fees: 1, clearance: 1, general: 0 } },
  { key: "general", docs: 2, pct: 100, bars: { results: 0, fees: 1, clearance: 0, general: 1 } },
];

export function LevelTimelineKpi() {
  const [sel, setSel] = React.useState(1);
  const cur = SEED[sel];

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.06)] transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(15,23,42,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-semibold text-[#0F172A]">Level Vault — 100L → 500L + General</div>
        <div className="rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8]">
          25 documents · demo vault
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {SEED.map((s, i) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setSel(i)}
            aria-pressed={i === sel}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-200",
              i === sel
                ? "border-[#2563EB] bg-[#2563EB] text-white shadow-[0_4px_14px_rgba(37,99,235,0.35)]"
                : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#2563EB]/50 hover:bg-[#EFF6FF]"
            )}
          >
            {LEVEL_META[s.key].short}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-[#F8FAFC] p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-[#475569]">Documents</div>
          <div className="mt-1 text-2xl font-bold text-[#0F172A]">{cur.docs}</div>
        </div>
        <div className="rounded-xl bg-[#F8FAFC] p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-[#475569]">Completeness</div>
          <div className="mt-1 text-2xl font-bold text-[#2563EB]">{cur.pct}%</div>
        </div>
        <div className="rounded-xl bg-[#F8FAFC] p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-[#475569]">Physical tags</div>
          <div className="mt-1 text-2xl font-bold text-[#0F172A]">{cur.docs}</div>
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between text-[11px] text-[#475569]">
          <span>{LEVEL_META[cur.key].label} · clearance readiness</span>
          <span className="font-semibold tabular-nums text-[#2563EB]">{cur.pct}%</span>
        </div>
        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
          <div
            className="dv-shimmer h-full rounded-full bg-[#2563EB] transition-[width] duration-500 ease-out"
            style={{ width: `${cur.pct}%` }}
          />
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {CATEGORIES.map((cat) => {
          const n = cur.bars[cat];
          return (
            <div key={cat} className="flex items-center gap-2.5 text-[11px]">
              <span className="w-36 shrink-0 truncate text-[#475569]">
                {CATEGORY_META[cat].emoji} {CATEGORY_META[cat].label}
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#F1F5F9]">
                <div
                  className={cn(
                    "h-full rounded-full transition-[width] duration-500 ease-out",
                    n > 0 ? "bg-[#2563EB]" : "bg-transparent"
                  )}
                  style={{ width: `${Math.min(100, n * 50)}%` }}
                />
              </div>
              <span className="w-4 text-right font-semibold tabular-nums text-[#0F172A]">{n}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── 2 · Before vs After Thermal Receipt Clean-Copy Slider ─────────── */

function ReceiptDoc({ faded }: { faded?: boolean }) {
  return (
    <div
      className={cn(
        "relative mx-auto w-full max-w-[290px] rounded-md border border-[#E2E8F0] bg-white px-4 py-4 font-mono text-[10px] leading-[1.7] text-[#0F172A] shadow-sm",
        faded && "opacity-[0.58] grayscale contrast-[0.72] brightness-[1.14] blur-[0.4px]"
      )}
    >
      {faded && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-md"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, rgba(120,130,150,0.10) 0px, rgba(120,130,150,0.10) 1px, transparent 1px, transparent 4px)",
          }}
        />
      )}
      <div className="text-center">
        <div className="text-[11px] font-bold tracking-wide">FEDERAL UNIVERSITY OF TECHNOLOGY</div>
        <div className="text-[9px] tracking-[0.18em]">BURSARY UNIT — OFFICIAL RECEIPT</div>
      </div>
      <div className="my-2 border-t border-dashed border-[#94A3B8]" />
      <div className="flex justify-between"><span>Receipt No:</span><span>FUT/BUR/24/01832</span></div>
      <div className="flex justify-between"><span>Matric No:</span><span>19/0401/025</span></div>
      <div className="flex justify-between"><span>Name:</span><span>OKONKWO, A. C.</span></div>
      <div className="flex justify-between"><span>Session:</span><span>2023/2024 · 1st Sem</span></div>
      <div className="flex justify-between"><span>Department:</span><span>Computer Eng.</span></div>
      <div className="my-2 border-t border-dashed border-[#94A3B8]" />
      <div className="flex justify-between"><span>Dept. Dues + Lab Levy</span><span>₦45,000.00</span></div>
      <div className="flex justify-between"><span>Teller No:</span><span>0043821765</span></div>
      <div className="flex justify-between"><span>Date:</span><span>14 FEB 2024</span></div>
      <div className="my-2 border-t border-dashed border-[#94A3B8]" />
      <div className="flex justify-between text-[8px] text-[#475569]">
        <span>Cashier: ______</span>
        <span>Bursar: ______</span>
      </div>
    </div>
  );
}

export function ReceiptCleanSlider() {
  const [pos, setPos] = React.useState(55);

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.06)] transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(15,23,42,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-semibold text-[#0F172A]">Snap &amp; Clean — drag to reveal</div>
        <div className="flex gap-1.5">
          {([["Before", 0], ["Wipe", 55], ["After", 100]] as const).map(([label, v]) => (
            <button
              key={label}
              type="button"
              onClick={() => setPos(v)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors",
                (pos <= 15 ? 0 : pos >= 85 ? 100 : 55) === v
                  ? "border-[#0284C7] bg-[#0284C7] text-white"
                  : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0284C7]/50 hover:text-[#0284C7]"
              )}
            >
              {label === "Wipe" ? "Wipe ⋅ drag" : label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mt-3 h-[360px] overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-3">
        <div aria-hidden className="absolute inset-0 flex items-start justify-center">
          <ReceiptDoc faded />
        </div>
        <div
          className="absolute inset-0 flex items-start justify-center"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        >
          <ReceiptDoc />
        </div>
        <div
          aria-hidden
          className="absolute inset-y-0 w-[2px] bg-[#2563EB] shadow-[0_0_12px_rgba(37,99,235,0.5)]"
          style={{ left: `calc(${pos}% - 1px)` }}
        />
        <div
          aria-hidden
          className="absolute top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#2563EB] bg-white text-[11px] font-bold text-[#2563EB] shadow"
          style={{ left: `${pos}%` }}
        >
          ↔
        </div>
      </div>

      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Reveal the clean digital copy"
        className="mt-3 w-full accent-[#2563EB]"
      />
    </div>
  );
}

/* ── 3 · Physical File Location Tracker Card ───────────────────────── */

const LOCATIONS = [
  "Blue Lever-Arch File — Wardrobe Top Shelf",
  "Green Plastic Folder — Hostel Locker",
];

export function LocationTrackerCard() {
  const [run, setRun] = React.useState(0);
  const [loc, setLoc] = React.useState(0);

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.06)] transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(15,23,42,0.12)]">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
          <svg aria-hidden className="h-4 w-4 text-[#475569]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            readOnly
            value="200L Hostel Receipt"
            aria-label="Search query"
            className="w-full bg-transparent text-sm font-medium text-[#0F172A] outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setRun((k) => k + 1)}
          className="rounded-full bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(37,99,235,0.35)] transition-all hover:bg-[#1D4ED8] active:scale-[0.98]"
        >
          Search
        </button>
      </div>

      <div key={run} className="dv-run mt-4 space-y-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-lg">
              🧾
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-[#0F172A]">
                Hostel Accommodation Receipt
              </div>
              <div className="mt-0.5 text-xs text-[#475569]">
                200L · First Semester · Fees &amp; Dues Receipts · 14 Feb 2024
              </div>
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                ✓ Clean digital copy · verified
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border-2 border-[#2563EB]/25 bg-[#EFF6FF] p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1D4ED8]">
            📍 Physical location — pinned
          </div>
          <div className="mt-1.5 text-sm font-bold text-[#0F172A]">{LOCATIONS[loc]}</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {LOCATIONS.map((l, i) => (
              <button
                key={l}
                type="button"
                onClick={() => {
                  setLoc(i);
                  setRun((k) => k + 1);
                }}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors",
                  i === loc
                    ? "border-[#2563EB] bg-[#2563EB] text-white"
                    : "border-[#2563EB]/30 bg-white text-[#1D4ED8] hover:bg-[#2563EB]/10"
                )}
              >
                {i === loc ? "✓ " : "Re-pin → "}
                {l.split(" — ")[0]}
              </button>
            ))}
          </div>
          <div className="mt-1.5 text-xs text-[#475569]">
            Misplaced the paper original? Search once — see exactly where it lives.
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── 4 · Clearance Bundle Cover Sheet Preview ──────────────────────── */

const INDEX_ROWS = [
  "JAMB UTME Result Slip — 100L",
  "Admission Letter — 100L",
  "School Fees Receipt — 100L · 1st Sem",
  "Result Slip — 200L · 1st Sem",
  "Hostel Accommodation Receipt — 200L",
  "Departmental Dues Receipt — 300L",
  "Result Slip — 400L · 2nd Sem",
  "Final Clearance Form — 500L",
];

export function CoverSheetPreview() {
  const [checked, setChecked] = React.useState<boolean[]>(() => INDEX_ROWS.map(() => true));
  const on = checked.filter(Boolean).length;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_8px_24px_rgba(15,23,42,0.06)] transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(15,23,42,0.12)]">
      <div className="flex items-center justify-between bg-[#0F172A] px-4 py-3">
        <div className="text-xs font-bold tracking-[0.22em] text-white">DOCVAULT</div>
        <div className="text-[9px] font-semibold tracking-[0.16em] text-white/70">
          OFFICIAL CLEARANCE BUNDLE
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-[#E2E8F0] px-4 py-3 text-xs">
        <div>
          <div className="text-[9px] font-semibold uppercase tracking-wide text-[#475569]">Name</div>
          <div className="font-semibold text-[#0F172A]">Adaeze Chidinma Okonkwo</div>
        </div>
        <div>
          <div className="text-[9px] font-semibold uppercase tracking-wide text-[#475569]">Matric No.</div>
          <div className="font-semibold tabular-nums text-[#0F172A]">19/0401/025</div>
        </div>
        <div>
          <div className="text-[9px] font-semibold uppercase tracking-wide text-[#475569]">Department</div>
          <div className="font-semibold text-[#0F172A]">Computer Engineering</div>
        </div>
        <div>
          <div className="text-[9px] font-semibold uppercase tracking-wide text-[#475569]">Session</div>
          <div className="font-semibold tabular-nums text-[#0F172A]">2024/2025 · B.Eng</div>
        </div>
      </div>

      <div className="px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#475569]">
            Indexed documents — tap to toggle
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setChecked(INDEX_ROWS.map(() => true))}
              className="rounded-full border border-[#E2E8F0] px-2 py-0.5 text-[9px] font-semibold text-[#475569] transition-colors hover:border-[#2563EB]/40 hover:text-[#2563EB]"
            >
              Select all
            </button>
            <button
              type="button"
              onClick={() => setChecked(INDEX_ROWS.map(() => false))}
              className="rounded-full border border-[#E2E8F0] px-2 py-0.5 text-[9px] font-semibold text-[#475569] transition-colors hover:border-[#D97706]/40 hover:text-[#D97706]"
            >
              Clear
            </button>
          </div>
        </div>
        <ul className="mt-2 space-y-1">
          {INDEX_ROWS.map((row, i) => (
            <li key={row}>
              <button
                type="button"
                onClick={() =>
                  setChecked((prev) => prev.map((v, j) => (j === i ? !v : v)))
                }
                className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[11px] transition-colors hover:bg-[#F8FAFC]"
              >
                <span
                  className={cn(
                    "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[8px] font-bold",
                    checked[i]
                      ? "border-[#2563EB] bg-[#2563EB] text-white"
                      : "border-[#CBD5E1] bg-white text-transparent"
                  )}
                >
                  ✓
                </span>
                <span className="w-6 shrink-0 tabular-nums text-[#94A3B8]">{String(i + 1).padStart(2, "0")}</span>
                <span
                  className={cn(
                    "min-w-0 truncate",
                    checked[i] ? "text-[#0F172A]" : "text-[#94A3B8] line-through"
                  )}
                >
                  {row}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-[10px] text-[#475569]">
        <span>Generated by DOCvault · docvaultng.netlify.app</span>
        <span className="font-semibold tabular-nums text-[#2563EB]">{on} of 8 indexed</span>
      </div>
    </div>
  );
}

/* ── 5 · Queue vs Vault — clearance-time comparison ──────────────────── */

const QUEUE_STEPS: { label: string; mins: number }[] = [
  { label: "Queue — departmental office", mins: 45 },
  { label: "Hunt the file in the cabinet", mins: 30 },
  { label: "Queue — bursary window", mins: 35 },
  { label: "Photocopy & re-queue", mins: 20 },
  { label: "Queue — HOD signature", mins: 30 },
];

const VAULT_STEPS: { label: string; mins: number }[] = [
  { label: "Open your level vault", mins: 1 },
  { label: "Select clearance docs", mins: 1 },
  { label: "Tap Clearance Bundle", mins: 1 },
  { label: "Print or share the PDF", mins: 1 },
];

export function QueueChaosCompare() {
  const [run, setRun] = React.useState(0);
  const max = 45;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_8px_24px_rgba(15,23,42,0.06)] transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(15,23,42,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 py-3">
        <div className="text-sm font-semibold text-[#0F172A]">
          Clearance stopwatch — where the morning goes
        </div>
        <button
          type="button"
          onClick={() => setRun((k) => k + 1)}
          className="rounded-full border border-[#2563EB]/30 bg-[#EFF6FF] px-2.5 py-1 text-[10px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#2563EB]/15"
        >
          ↻ Replay bars
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-2">
        {/* the old way — queue grind */}
        <div className="rounded-2xl border border-[#D97706]/25 bg-[#FFFBEB] p-4">
          <div className="flex items-start justify-between gap-2">
            <span className="rounded-full bg-[#D97706] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
              The old way
            </span>
            <div className="text-right">
              <div className="text-2xl font-bold text-[#D97706]">
                <AnimatedNumber key={`qtot-${run}`} value={160} suffix=" min" />
              </div>
              <div className="text-[10px] text-[#92400E]">≈ 2 hrs 40 min · five queues</div>
            </div>
          </div>
          <ul className="mt-3 space-y-2">
            {QUEUE_STEPS.map((step, i) => (
              <li key={step.label}>
                <div className="flex items-baseline justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[#78350F]">{step.label}</span>
                  <span className="tabular-nums text-[#B45309]">{step.mins} min</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#FDE68A]/70">
                  <div
                    key={`q-${run}-${i}`}
                    className="dv-bar h-full rounded-full bg-[#D97706]"
                    style={{ width: `${Math.max(8, (step.mins / max) * 100)}%`, animationDelay: `${i * 90}ms` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* the DOCvault way — minutes, not mornings */}
        <div className="rounded-2xl border border-[#059669]/25 bg-[#ECFDF5] p-4">
          <div className="flex items-start justify-between gap-2">
            <span className="rounded-full bg-[#059669] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
              The DOCvault way
            </span>
            <div className="text-right">
              <div className="text-2xl font-bold text-[#059669]">
                <AnimatedNumber key={`vtot-${run}`} value={4} suffix=" min" />
              </div>
              <div className="text-[10px] text-[#065F46]">start → shareable PDF</div>
            </div>
          </div>
          <ul className="mt-3 space-y-2">
            {VAULT_STEPS.map((step, i) => (
              <li key={step.label}>
                <div className="flex items-baseline justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[#064E3B]">{step.label}</span>
                  <span className="tabular-nums text-[#047857]">{step.mins} min</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#A7F3D0]/70">
                  <div
                    key={`v-${run}-${i}`}
                    className="dv-bar h-full rounded-full bg-[#059669]"
                    style={{ width: `${Math.max(8, (step.mins / max) * 100)}%`, animationDelay: `${200 + i * 90}ms` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-center text-[11px] font-semibold text-[#334155]">
        <span className="text-[#059669]">≈ 40× faster</span> — the Clearance Bundle is ready before the first queue even moves.
      </div>
    </div>
  );
}

/* ── 6 · Slip rescue & physical-file tracing flow ───────────────────── */

const SHELF_ROWS = [
  { shelf: "Top shelf", item: "Blue Lever-Arch File", pinned: true },
  { shelf: "Middle shelf", item: "Green Plastic Folder", pinned: false },
  { shelf: "Bottom shelf", item: "Brown Box Files", pinned: false },
];

export function ReceiptRescueFlow() {
  const [run, setRun] = React.useState(0);

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_8px_24px_rgba(15,23,42,0.06)] transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(15,23,42,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 py-3">
        <div className="text-sm font-semibold text-[#0F172A]">
          Slip → clean copy → pinned file · the 15-second rescue
        </div>
        <button
          type="button"
          onClick={() => setRun((k) => k + 1)}
          className="rounded-full border border-[#2563EB]/30 bg-[#EFF6FF] px-2.5 py-1 text-[10px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#2563EB]/15"
        >
          ↻ Replay rescue
        </button>
      </div>

      <div key={`flow-${run}`} className="grid grid-cols-1 gap-2.5 p-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
        {/* 1 · faded thermal slip */}
        <div className="dv-run rounded-2xl border border-[#D97706]/25 bg-[#FFFBEB] p-3">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#B45309]">1 · Found</div>
          <div className="mt-2">
            <ReceiptDoc faded />
          </div>
          <div className="mt-2 rounded-full bg-[#D97706]/15 px-2.5 py-1 text-center text-[10px] font-semibold text-[#B45309]">
            Faded thermal · 48% legible
          </div>
        </div>

        {/* connector */}
        <div className="flex items-center justify-center">
          <div className="dv-pulse flex items-center gap-1 rounded-full bg-[#0284C7] px-3 py-1.5 text-[10px] font-bold text-white">
            Snap &amp; Clean <span aria-hidden>➜</span>
          </div>
        </div>

        {/* 2 · restored digital copy */}
        <div className="dv-run rounded-2xl border border-[#0284C7]/25 bg-[#F0F9FF] p-3" style={{ animationDelay: "120ms" }}>
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#0369A1]">2 · Restored</div>
          <div className="mt-2 rounded-md grad-ring p-1">
            <ReceiptDoc />
          </div>
          <div className="mt-2 rounded-full bg-[#0284C7]/12 px-2.5 py-1 text-center text-[10px] font-semibold text-[#0369A1]">
            Clean copy · hash-verified
          </div>
          <div className="dv-shimmer mt-1.5 h-1 rounded-full bg-[#0284C7]" />
        </div>

        {/* connector */}
        <div className="flex items-center justify-center">
          <div className="dv-pulse flex items-center gap-1 rounded-full bg-[#059669] px-3 py-1.5 text-[10px] font-bold text-white">
            Pin it <span aria-hidden>➜</span>
          </div>
        </div>

        {/* 3 · pinned physical location */}
        <div className="dv-run rounded-2xl border border-[#059669]/25 bg-[#ECFDF5] p-3" style={{ animationDelay: "240ms" }}>
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#047857]">3 · Traced</div>
          <div className="mt-2 space-y-1.5">
            {SHELF_ROWS.map((row) => (
              <div
                key={row.shelf}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors",
                  row.pinned
                    ? "border-[#059669] bg-white shadow-sm"
                    : "border-[#E2E8F0] bg-white/60"
                )}
              >
                <span className="text-[9px] font-bold uppercase tracking-wide text-[#94A3B8]">{row.shelf}</span>
                <span className="flex-1 truncate text-[10px] font-semibold text-[#334155]">{row.item}</span>
                {row.pinned ? (
                  <span className="rounded-full bg-[#059669] px-1.5 py-0.5 text-[8px] font-bold text-white">📍 PINNED</span>
                ) : (
                  <span className="rounded-full border border-[#E2E8F0] px-1.5 py-0.5 text-[8px] font-semibold text-[#94A3B8]">empty</span>
                )}
              </div>
            ))}
          </div>
          <div className="mt-2 rounded-full bg-[#059669]/15 px-2.5 py-1 text-center text-[10px] font-semibold text-[#047857]">
            Lookup: found in 12 sec
          </div>
        </div>
      </div>

      {/* contrast strip — search time */}
      <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <div className="flex items-baseline justify-between text-[11px]">
              <span className="font-semibold text-[#78350F]">Searching by hand</span>
              <span className="font-bold tabular-nums text-[#D97706]">
                <AnimatedNumber key={`hand-${run}`} value={25} suffix=" min" />
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#FDE68A]/70">
              <div key={`hb-${run}`} className="dv-bar h-full rounded-full bg-[#D97706]" style={{ width: "100%" }} />
            </div>
          </div>
          <div>
            <div className="flex items-baseline justify-between text-[11px]">
              <span className="font-semibold text-[#064E3B]">DOCvault lookup</span>
              <span className="font-bold tabular-nums text-[#059669]">
                <AnimatedNumber key={`fast-${run}`} value={12} suffix=" sec" />
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#A7F3D0]/70">
              <div key={`fb-${run}`} className="dv-bar h-full rounded-full bg-[#059669]" style={{ width: "8%" }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
