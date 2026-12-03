"use client";

/**
 * Gamma-style interactive pitch deck shell.
 * Vertical scroll-snap presentation with keyboard controls, a floating
 * controller, a top progress bar, and hardware-accelerated reveal motion.
 */

import * as React from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Maximize2, Minimize2 } from "lucide-react";
import { SLIDES } from "./slides";
import { PitchNavContext } from "./pitch-nav";

const REVEAL_CSS = `
  [data-anim="on"] .dv-r { opacity: 0; transform: translateY(18px); }
  [data-anim="on"] [data-in] .dv-r {
    opacity: 1; transform: none;
    transition: opacity .7s cubic-bezier(.2,.7,.2,1), transform .7s cubic-bezier(.2,.7,.2,1);
    transition-delay: calc(var(--i, 0) * 80ms);
  }
  @keyframes dv-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
  .dv-run { animation: dv-rise .5s cubic-bezier(.2,.7,.2,1) both; }
  @media (prefers-reduced-motion: reduce) {
    [data-anim="on"] .dv-r, [data-anim="on"] [data-in] .dv-r {
      opacity: 1 !important; transform: none !important; transition: none !important;
    }
    .dv-run { animation: none; }
  }
`;

export function PitchDeck() {
  const [active, setActive] = React.useState(0);
  const [fullscreen, setFullscreen] = React.useState(false);
  const sectionRefs = React.useRef<(HTMLElement | null)[]>([]);
  const reduceRef = React.useRef(false);

  /* Arm reveal animations only when motion is welcome (before paint). */
  React.useLayoutEffect(() => {
    const root = document.getElementById("pitch-root");
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    reduceRef.current = reduced;
    if (!reduced) root.setAttribute("data-anim", "on");
  }, []);

  /* Reveal + active-slide tracking. */
  React.useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const idx = Number((e.target as HTMLElement).dataset.index);
          if (e.isIntersecting) {
            e.target.setAttribute("data-in", "true");
            if (e.intersectionRatio >= 0.5) setActive(idx);
          }
        }
      },
      { threshold: [0.25, 0.5] }
    );
    for (const el of sectionRefs.current) if (el) obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const go = React.useCallback((i: number) => {
    const t = Math.max(0, Math.min(SLIDES.length - 1, i));
    sectionRefs.current[t]?.scrollIntoView({
      behavior: reduceRef.current ? "auto" : "smooth",
      block: "start",
    });
  }, []);

  const toggleFs = React.useCallback(() => {
    try {
      if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.();
      else void document.exitFullscreen?.();
    } catch {
      /* fullscreen unavailable — ignore */
    }
  }, []);

  React.useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  /* Keyboard controls (skip while typing or using form controls). */
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)
      )
        return;
      switch (e.key) {
        case "ArrowRight":
        case "ArrowDown":
        case "PageDown":
        case " ":
          e.preventDefault();
          go(active + 1);
          break;
        case "ArrowLeft":
        case "ArrowUp":
        case "PageUp":
          e.preventDefault();
          go(active - 1);
          break;
        case "f":
        case "F":
          toggleFs();
          break;
        case "Home":
          go(0);
          break;
        case "End":
          go(SLIDES.length - 1);
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, go, toggleFs]);

  const nav = React.useMemo(() => ({ go, toggleFs }), [go, toggleFs]);

  return (
    <PitchNavContext.Provider value={nav}>
      <style>{REVEAL_CSS}</style>

      {/* top progress bar */}
      <div className="fixed inset-x-0 top-0 z-40 h-1 bg-[#E2E8F0]" aria-hidden>
        <div
          className="h-full bg-[#2563EB] transition-[width] duration-500 ease-out"
          style={{ width: `${((active + 1) / SLIDES.length) * 100}%` }}
        />
      </div>

      <div
        id="pitch-root"
        className="relative h-[100svh] w-full snap-y snap-mandatory overflow-y-scroll bg-[#F8FAFC] text-[#0F172A]"
      >
        {SLIDES.map((s, i) => (
          <section
            key={s.id}
            data-index={i}
            ref={(el) => {
              sectionRefs.current[i] = el;
            }}
            className="dv-slide min-h-[100svh] w-full snap-start snap-always"
            aria-label={`Slide ${i + 1} of ${SLIDES.length}`}
          >
            <div className="mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col justify-center px-5 pb-24 pt-14 sm:px-8">
              {s.node}
            </div>
          </section>
        ))}
      </div>

      {/* floating presentation controller */}
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white/90 px-2 py-2 shadow-[0_10px_30px_rgba(15,23,42,0.16)] backdrop-blur">
        <button
          type="button"
          onClick={() => go(active - 1)}
          disabled={active === 0}
          aria-label="Previous slide"
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#0F172A] transition-colors hover:bg-[#EFF6FF] disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="px-2 text-xs font-semibold tabular-nums text-[#0F172A]">
          {active + 1} / {SLIDES.length}
        </span>
        <button
          type="button"
          onClick={() => go(active + 1)}
          disabled={active === SLIDES.length - 1}
          aria-label="Next slide"
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#0F172A] transition-colors hover:bg-[#EFF6FF] disabled:opacity-30"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={toggleFs}
          aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#0F172A] transition-colors hover:bg-[#EFF6FF]"
        >
          {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
        <a
          href="https://docvaultng.netlify.app"
          target="_blank"
          rel="noreferrer"
          className="ml-1 hidden items-center gap-1.5 rounded-full bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] sm:inline-flex"
        >
          Launch Live App <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </PitchNavContext.Provider>
  );
}
