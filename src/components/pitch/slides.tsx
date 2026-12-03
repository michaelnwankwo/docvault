"use client";

/**
 * The 11-slide DOCvault pitch narrative.
 * Each entry renders inside a full-viewport scroll-snap section (see pitch-deck.tsx).
 */

import * as React from "react";
import {
  ArrowRight,
  Check,
  FileText,
  FolderOpen,
  ScanLine,
  Search,
  Users,
  X,
} from "lucide-react";
import { PitchNavContext } from "./pitch-nav";
import {
  AnimatedNumber,
  AppFrame,
  CoverSheetPreview,
  LevelTimelineKpi,
  LocationTrackerCard,
  ReceiptCleanSlider,
} from "./mini-ui";

/* ── shared building blocks ────────────────────────────────────────── */

function r(i: number) {
  return { className: "dv-r", style: { "--i": i } as React.CSSProperties };
}

type Tone = "blue" | "indigo" | "emerald" | "amber" | "cyan";

const TONE: Record<Tone, { fg: string; bg: string; bd: string; glow: string }> = {
  blue: { fg: "#2563EB", bg: "#EFF6FF", bd: "rgba(37,99,235,0.25)", glow: "rgba(37,99,235,0.16)" },
  indigo: { fg: "#4F46E5", bg: "#EEF2FF", bd: "rgba(79,70,229,0.25)", glow: "rgba(79,70,229,0.15)" },
  emerald: { fg: "#059669", bg: "#ECFDF5", bd: "rgba(5,150,105,0.25)", glow: "rgba(5,150,105,0.15)" },
  amber: { fg: "#D97706", bg: "#FFFBEB", bd: "rgba(217,119,6,0.25)", glow: "rgba(217,119,6,0.16)" },
  cyan: { fg: "#0284C7", bg: "#F0F9FF", bd: "rgba(2,132,199,0.25)", glow: "rgba(2,132,199,0.16)" },
};

function ToneBlob({ tone }: { tone: Tone }) {
  return (
    <div
      aria-hidden
      className="dv-float pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full blur-3xl"
      style={{ background: TONE[tone].glow }}
    />
  );
}

function Kicker({ children, tone = "blue" }: { children: React.ReactNode; tone?: Tone }) {
  const t = TONE[tone];
  return (
    <div {...r(0)}>
      <span
        className="inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em]"
        style={{ color: t.fg, background: t.bg, borderColor: t.bd }}
      >
        {children}
      </span>
    </div>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return (
    <h2 {...r(1)} className="mt-4 text-3xl font-bold leading-[1.08] tracking-tight text-[#0F172A] sm:text-5xl">
      {children}
    </h2>
  );
}

function Bullets({ items, start = 2 }: { items: React.ReactNode[]; start?: number }) {
  return (
    <ul className="mt-6 space-y-3">
      {items.map((item, i) => (
        <li key={i} {...r(start + i)} className="flex items-start gap-2.5">
          <Check className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB]" strokeWidth={2.5} />
          <span className="text-sm leading-relaxed text-[#334155] sm:text-base">{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`grad-ring rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.06)] transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(15,23,42,0.12)] sm:p-6 ${className}`}>
      {children}
    </div>
  );
}

function Cta({
  href,
  onClick,
  variant = "primary",
  children,
}: {
  href?: string;
  onClick?: () => void;
  variant?: "primary" | "ghost";
  children: React.ReactNode;
}) {
  const cls =
    variant === "primary"
      ? "inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(37,99,235,0.35)] transition-all hover:bg-[#1D4ED8] active:scale-[0.98]"
      : "inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-5 py-3 text-sm font-semibold text-[#0F172A] transition-all hover:border-[#2563EB]/50 hover:bg-[#EFF6FF]";
  if (href) {
    return (
      <a href={href} className={cls} {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      {children}
    </button>
  );
}

/* ── slides ────────────────────────────────────────────────────────── */

const Slide01 = () => {
  const nav = React.useContext(PitchNavContext);
  return (
    <div className="text-center">
      <ToneBlob tone="blue" />
      <div {...r(0)} className="flex justify-center">
        <span className="inline-flex items-center rounded-full border border-[#2563EB]/20 bg-[#EFF6FF] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#2563EB]">
          Investor &amp; Judge Pitch · 2026
        </span>
      </div>
      <h1 {...r(1)} className="mt-8 text-6xl font-bold tracking-tight text-[#0F172A] sm:text-8xl">
        DOC<span className="text-[#2563EB]">vault</span>
      </h1>
      <p {...r(2)} className="mx-auto mt-5 max-w-3xl text-lg font-medium text-[#0F172A] sm:text-2xl">
        Registrar-Grade Academic Archive &amp; Physical-to-Digital Clearance Vault
      </p>
      <p {...r(3)} className="mx-auto mt-3 max-w-2xl text-sm text-[#475569] sm:text-lg">
        From fading thermal receipts and misplaced files to one-tap graduation clearance.
      </p>
      <div {...r(4)} className="mt-9 flex flex-wrap items-center justify-center gap-3">
        <Cta
          onClick={() => {
            nav.toggleFs();
            nav.go(1, 1);
          }}
        >
          Start Presentation <ArrowRight className="h-4 w-4" />
        </Cta>
        <Cta href="/dashboard" variant="ghost">
          Try Live Demo
        </Cta>
        <Cta href="https://docvaultng.netlify.app" variant="ghost">
          🔗 docvaultng.netlify.app
        </Cta>
      </div>
    </div>
  );
};

const Slide02 = () => (
  <div>
    <ToneBlob tone="amber" />
    <Kicker tone="amber">The Hook</Kicker>
    <Title>Clearance week.<br />The misplaced-file panic is real.</Title>
    <Bullets
      items={[
        <>4–5 years of scattered slips, receipts, and forms.</>,
        <>Thermal bursary receipts that <strong className="text-[#0F172A]">fade to blank in weeks</strong>.</>,
        <>Frantic hunts for where the paper original was kept.</>,
        <>Costing students <strong className="text-[#0F172A]">weeks of delay</strong> and <strong className="text-[#0F172A]">₦20,000+</strong> in replacements.</>,
      ]}
    />
    <div {...r(6)} className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
      {[
        { v: <AnimatedNumber value={5} suffix="+ yrs" />, l: "of academic records at risk" },
        { v: <AnimatedNumber value={20000} prefix="₦" suffix="+" />, l: "lost to replacements & reprints" },
        { v: <AnimatedNumber value={3} suffix=" wks" />, l: "of clearance delay, typically" },
      ].map((k, i) => (
        <div key={i} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.06)] transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(15,23,42,0.12)]">
          <div className="text-3xl font-bold text-[#2563EB] sm:text-4xl">{k.v}</div>
          <div className="mt-1 text-xs text-[#475569]">{k.l}</div>
        </div>
      ))}
    </div>
  </div>
);

const Slide03 = () => (
  <div>
    <ToneBlob tone="indigo" />
    <Kicker tone="indigo">Why Current Tools Fail</Kicker>
    <Title>Two tools. Neither built for a student&apos;s file.</Title>
    <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div {...r(2)}>
        <Panel className="h-full">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="h-5 w-5 text-[#94A3B8]" />
            <div className="text-base font-bold text-[#0F172A]">Google Drive — flat junk drawer</div>
          </div>
          <ul className="mt-4 space-y-2">
            {["IMG_2024.jpg", "Scan_043.pdf", "receipt_final_v2 (1).jpg", "Untitled document.pdf"].map((f) => (
              <li key={f} className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                <FileText className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                <span className="truncate font-mono text-xs text-[#475569]">{f}</span>
                <span className="ml-auto shrink-0 text-[10px] text-[#94A3B8]">2 yrs ago</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-[#475569]">
            <strong className="text-[#0F172A]">No structure.</strong> No levels, semesters, or categories.
          </p>
        </Panel>
      </div>
      <div {...r(3)}>
        <Panel className="h-full">
          <div className="flex items-center gap-2.5">
            <ScanLine className="h-5 w-5 text-[#94A3B8]" />
            <div className="text-base font-bold text-[#0F172A]">Generic scanners</div>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" strokeWidth={2.5} />
              <span className="text-[#334155]">Cleans one page beautifully.</span>
            </li>
            {[
              "Don't organize by academic level",
              "Never compile clearance bundles",
              "No memory of where the physical file lives",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <X className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" strokeWidth={2.5} />
                <span className="text-[#334155]">{t}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-[#475569]">
            <strong className="text-[#0F172A]">A clean page is not an archive.</strong>
          </p>
        </Panel>
      </div>
    </div>
  </div>
);

const Slide04 = () => (
  <div>
    <ToneBlob tone="emerald" />
    <Kicker tone="emerald">The Solution</Kicker>
    <Title>Two-way academic control.</Title>
    <Bullets
      items={[
        <>Instant <strong className="text-[#0F172A]">clean digital copies</strong> structured by <strong className="text-[#0F172A]">100L–500L &gt; Semester &gt; Category</strong> (Results · Fee Receipts · Clearance · General).</>,
        <>Paired with <strong className="text-[#0F172A]">Physical Location Tracking</strong> — every hard copy gets an exact address.</>,
        <>Digital speed where it counts. Physical certainty where it matters.</>,
      ]}
    />
    <div {...r(5)} className="mt-8">
      <AppFrame label="/dashboard">
        <LevelTimelineKpi />
      </AppFrame>
    </div>
  </div>
);

const Slide05 = () => (
  <div>
    <ToneBlob tone="cyan" />
    <Kicker tone="cyan">The Product Pipeline</Kicker>
    <Title>Snap to clearance in four steps.</Title>
    <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[
        { n: "01", t: "Snap & Clean", d: "Perspective warp + contrast enhancement rescues faded thermal receipts." },
        { n: "02", t: "Smart OCR & Auto-Tag", d: "Extracts matric number, session, and course codes automatically." },
        { n: "03", t: "Pin Physical Location", d: "Logs exact folder, shelf, or drawer where the hard copy is stored." },
        { n: "04", t: "One-Tap Clearance Bundle", d: "Merges records into an indexed PDF with an official cover sheet." },
      ].map((s, i) => (
        <div key={s.n} {...r(2 + i)}>
          <Panel className="h-full">
            <div className="text-2xl font-bold text-[#2563EB]">{s.n}</div>
            <div className="mt-1.5 text-sm font-bold text-[#0F172A]">{s.t}</div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">{s.d}</p>
          </Panel>
        </div>
      ))}
    </div>
    <div {...r(6)} className="mt-6">
      <AppFrame label="/scan">
        <ReceiptCleanSlider />
      </AppFrame>
    </div>
  </div>
);

const Slide06 = () => (
  <div>
    <ToneBlob tone="blue" />
    <Kicker tone="blue">Spotlight Feature</Kicker>
    <Title>Physical File Location Tracker.</Title>
    <div className="mt-7 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <div>
        <Bullets
          items={[
            <>Search: <strong className="text-[#0F172A]">&quot;200L Hostel Receipt&quot;</strong>.</>,
            <>Surfaces the <strong className="text-[#0F172A]">clean scan</strong> and the <strong className="text-[#0F172A]">exact physical location</strong> — e.g. <em className="text-[#1D4ED8]">&quot;Green Plastic Folder — Hostel Locker&quot;</em>.</>,
            <>Eliminates misplaced-file panic in one search.</>,
          ]}
        />
      </div>
      <div {...r(5)}>
        <AppFrame label="/vault/200L">
          <LocationTrackerCard />
        </AppFrame>
      </div>
    </div>
  </div>
);

const Slide07 = () => (
  <div>
    <ToneBlob tone="indigo" />
    <Kicker tone="indigo">Engineering</Kicker>
    <Title>Nigerian-first engineering &amp; security.</Title>
    <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
      {[
        { t: "~300KB / doc", d: "Client-side image compression built for low-data campus networks." },
        { t: "Offline-first queue", d: "IndexedDB upload queue — spotty data never loses a scan." },
        { t: "Full-text OCR search", d: "Find any document by the words printed inside it." },
        { t: "PIN + NDPR RLS", d: "4-digit App PIN for shared phones + Row-Level Security, NDPR-aligned." },
      ].map((c, i) => (
        <div key={c.t} {...r(2 + i)}>
          <Panel className="h-full">
            <div className="text-lg font-bold text-[#0F172A]">{c.t}</div>
            <p className="mt-1.5 text-sm text-[#475569]">{c.d}</p>
          </Panel>
        </div>
      ))}
    </div>
  </div>
);

const Slide08 = () => (
  <div>
    <ToneBlob tone="emerald" />
    <Kicker tone="emerald">Live MVP &amp; Validation</Kicker>
    <Title>Working production build — not a mockup.</Title>
    <div className="mt-7 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <div>
        <Bullets
          items={[
            <><strong className="text-[#0F172A]">One-Click Demo Mode</strong> — full experience in seconds.</>,
            <>Seeded <strong className="text-[#0F172A]">100L–500L Nigerian university records</strong>, ready instantly.</>,
            <>Instant OCR search + <strong className="text-[#0F172A]">one-tap PDF bundle export</strong> with official cover sheet.</>,
          ]}
        />
        <div {...r(5)} className="mt-6">
          <Cta href="https://docvaultng.netlify.app">
            Open Live Build <ArrowRight className="h-4 w-4" />
          </Cta>
        </div>
      </div>
      <div {...r(5)}>
        <AppFrame label="/bundles">
          <CoverSheetPreview />
        </AppFrame>
      </div>
    </div>
  </div>
);

const Slide09 = () => (
  <div>
    <ToneBlob tone="amber" />
    <Kicker tone="amber">Business Model</Kicker>
    <Title>B2C wedge → institutional B2B.</Title>
    <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
      {[
        {
          tag: "Free Tier",
          price: "₦0",
          lines: ["Core scan", "Level vault", "Physical location tracking"],
          hi: false,
        },
        {
          tag: "Grad Kit / Student Pro",
          price: "₦1,500–₦2,500",
          lines: ["Unlimited clearance bundles", "Verified share links"],
          hi: true,
        },
        {
          tag: "Departmental B2B",
          price: "₦250 / graduand",
          lines: ["Digital Clearance Station per faculty", "~₦375k per faculty, per session"],
          hi: false,
        },
      ].map((tier, i) => (
        <div key={tier.tag} {...r(2 + i)}>
          <div
            className={`h-full rounded-2xl border bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.06)] transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(15,23,42,0.12)] ${
              tier.hi ? "border-2 border-[#2563EB]" : "border border-[#E2E8F0]"
            }`}
          >
            {tier.hi && (
              <div className="mb-2 inline-flex rounded-full bg-[#2563EB] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
                Student favourite
              </div>
            )}
            <div className="text-sm font-semibold text-[#475569]">{tier.tag}</div>
            <div className="mt-1 text-2xl font-bold text-[#0F172A]">{tier.price}</div>
            <ul className="mt-3 space-y-1.5">
              {tier.lines.map((l) => (
                <li key={l} className="flex items-start gap-2 text-xs text-[#334155]">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" strokeWidth={2.5} />
                  {l}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ))}
    </div>
  </div>
);

const Slide10 = () => (
  <div>
    <ToneBlob tone="cyan" />
    <Kicker tone="cyan">Go-To-Market</Kicker>
    <Title>Three campus spikes per session.</Title>
    <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
      {[
        { n: "Spike 1", t: "Registration & Bursary Week", d: "Thermal receipts flood in — capture the moment." },
        { n: "Spike 2", t: "Exam Results Week", d: "Result slips get vaulted and shared with home." },
        { n: "Spike 3", t: "Final-Year Clearance / NYSC", d: "Bundles become mission-critical — conversion peaks." },
      ].map((s, i) => (
        <div key={s.n} {...r(2 + i)}>
          <Panel className="h-full">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#2563EB]">{s.n}</div>
            <div className="mt-1.5 text-base font-bold text-[#0F172A]">{s.t}</div>
            <p className="mt-1.5 text-sm text-[#475569]">{s.d}</p>
          </Panel>
        </div>
      ))}
    </div>
    <div {...r(5)} className="mt-6">
      <Panel>
        <div className="flex items-start gap-3">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB]" />
          <div>
            <div className="text-sm font-bold text-[#0F172A]">Departmental Class Rep ambassadors</div>
            <p className="mt-1 text-sm text-[#475569]">
              Trusted peer distribution, department by department — zero paid acquisition at the wedge.
            </p>
          </div>
        </div>
      </Panel>
    </div>
  </div>
);

const Slide11 = () => (
  <div className="text-center">
    <ToneBlob tone="blue" />
    <div {...r(0)} className="flex justify-center">
      <span className="inline-flex items-center rounded-full border border-[#2563EB]/20 bg-[#EFF6FF] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#2563EB]">
        The Close
      </span>
    </div>
    <h2 {...r(1)} className="mx-auto mt-7 max-w-4xl text-4xl font-bold leading-[1.06] tracking-tight text-[#0F172A] sm:text-6xl">
      Making Academic Document Panic <span className="text-[#2563EB]">Extinct.</span>
    </h2>
    <p {...r(2)} className="mx-auto mt-4 max-w-2xl text-sm text-[#475569] sm:text-lg">
      One-click demo mode → instant OCR search → one-tap clearance bundle.
    </p>
    <div {...r(3)} className="mt-8 flex flex-wrap items-center justify-center gap-3">
      <Cta href="/dashboard">
        Open Live Demo — One-Click Demo Mode <ArrowRight className="h-4 w-4" />
      </Cta>
      <Cta href="https://docvaultng.netlify.app" variant="ghost">
        🔗 docvaultng.netlify.app
      </Cta>
    </div>
    <div {...r(4)} className="mt-10 text-xs text-[#94A3B8]">
      <Search className="mr-1.5 inline h-3.5 w-3.5" />
      DOCvault · registrar-grade academic archive for Nigerian universities
    </div>
  </div>
);

export const SLIDES: { id: string; node: React.ReactNode }[] = [
  { id: "title", node: <Slide01 /> },
  { id: "hook", node: <Slide02 /> },
  { id: "problem", node: <Slide03 /> },
  { id: "solution", node: <Slide04 /> },
  { id: "pipeline", node: <Slide05 /> },
  { id: "spotlight", node: <Slide06 /> },
  { id: "engineering", node: <Slide07 /> },
  { id: "mvp", node: <Slide08 /> },
  { id: "business", node: <Slide09 /> },
  { id: "gtm", node: <Slide10 /> },
  { id: "close", node: <Slide11 /> },
];
