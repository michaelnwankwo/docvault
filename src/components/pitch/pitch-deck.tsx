"use client";

/**
 * Gamma-style interactive pitch deck shell.
 * Horizontal left/right slide rail with direction-aware motion, a 4-second
 * smart auto-advance timer (hover pause + manual toggle), and a floating
 * presentation controller with dots, replay, and fullscreen.
 */

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { SLIDES } from "./slides";
import { PitchNavContext, type PitchDir } from "./pitch-nav";

const AUTO_MS = 4000;

const REVEAL_CSS = `
  [data-anim="on"] .dv-r { opacity: 0; transform: translate3d(calc(var(--dir, 1) * 18px), 10px, 0); }
  [data-anim="on"] [data-in] .dv-r {
    opacity: 1; transform: none;
    transition: opacity .55s cubic-bezier(.2,.7,.2,1), transform .55s cubic-bezier(.2,.7,.2,1);
    transition-delay: calc(var(--i, 0) * 70ms);
  }
  @keyframes dv-rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  .dv-run { animation: dv-rise .45s cubic-bezier(.2,.7,.2,1) both; }
  @keyframes dv-fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  .dv-timer { transform-origin: left center; animation: dv-fill 4000ms linear forwards; }
  @keyframes dv-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-14px); } }
  .dv-float { animation: dv-float 9s ease-in-out infinite; }
  @keyframes dv-pulse { 0%, 100% { opacity: 0.55; } 50% { opacity: 0.9; } }
  .dv-pulse { animation: dv-pulse 6s ease-in-out infinite; }
  .grad-ring {
    border: 1px solid transparent;
    background: linear-gradient(#ffffff, #ffffff) padding-box,
      linear-gradient(135deg, rgba(37,99,235,0.35), rgba(79,70,229,0.22), rgba(2,132,199,0.32)) border-box;
  }
  .dv-shimmer {
    background-image: linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.45) 50%, rgba(255,255,255,0) 100%);
    background-size: 220% 100%;
    animation: dv-shine 2.4s linear infinite;
  }
  @keyframes dv-shine { from { background-position: 220% 0; } to { background-position: -220% 0; } }
  .dv-bar { transform-origin: left center; animation: dv-fill .8s cubic-bezier(.2,.7,.2,1) both; }
  /* Per-slide vertical scroll with subtle brand-tinted scrollbar. */
  .dv-slide-scroll { scrollbar-width: thin; scrollbar-color: rgba(37,99,235,0.35) transparent; overscroll-behavior: contain; }
  .dv-slide-scroll::-webkit-scrollbar { width: 6px; }
  .dv-slide-scroll::-webkit-scrollbar-thumb { background: rgba(37,99,235,0.35); border-radius: 999px; }
  .dv-slide-scroll::-webkit-scrollbar-track { background: transparent; }
  /* Stage padding: safe-area aware, breakpoint scaled, clearance-first. */
  .dv-stage-pad {
    padding-left: max(1.25rem, env(safe-area-inset-left));
    padding-right: max(1.25rem, env(safe-area-inset-right));
    padding-top: max(4.5rem, calc(env(safe-area-inset-top) + 3.75rem));
    padding-bottom: max(8.75rem, calc(env(safe-area-inset-bottom) + 8.25rem));
  }
  @media (min-width: 640px) {
    .dv-stage-pad {
      padding-left: max(2.5rem, env(safe-area-inset-left));
      padding-right: max(2.5rem, env(safe-area-inset-right));
    }
  }
  @media (max-height: 560px) {
    .dv-stage-pad { padding-top: max(3.25rem, calc(env(safe-area-inset-top) + 2.75rem)); }
  }
  @media (prefers-reduced-motion: reduce) {
    [data-anim="on"] .dv-r, [data-anim="on"] [data-in] .dv-r {
      opacity: 1 !important; transform: none !important; transition: none !important;
    }
    .dv-run, .dv-float, .dv-pulse, .dv-shimmer, .dv-bar { animation: none !important; }
    .dv-timer { animation: none !important; transform: scaleX(1); }
  }
`;

export function PitchDeck() {
  const [active, setActive] = React.useState(0);
  const [dir, setDir] = React.useState<PitchDir>(1);
  const [fullscreen, setFullscreen] = React.useState(false);
  const [autoOn, setAutoOn] = React.useState(true);
  const [hover, setHover] = React.useState(false);
  const [timerKey, setTimerKey] = React.useState(0);

  const activeRef = React.useRef(0);
  activeRef.current = active;
  const remainingRef = React.useRef(AUTO_MS);
  const startedAtRef = React.useRef(0);
  /* Marks a manual nav/reset so the timer teardown never banks stale remainder. */
  const manualRef = React.useRef(false);
  const timeoutRef = React.useRef<number | null>(null);
  const reduceRef = React.useRef(false);

  /* Arm reveal animations only when motion is welcome (before paint). */
  React.useLayoutEffect(() => {
    const root = document.getElementById("pitch-root");
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    reduceRef.current = reduced;
    if (!reduced) root.setAttribute("data-anim", "on");
  }, []);

  const resetTimer = React.useCallback(() => {
    manualRef.current = true;
    remainingRef.current = AUTO_MS;
    setTimerKey((k) => k + 1);
  }, []);

  const go = React.useCallback(
    (i: number, d?: PitchDir) => {
      const t = Math.max(0, Math.min(SLIDES.length - 1, i));
      setDir(d ?? (t >= activeRef.current ? 1 : -1));
      setActive(t);
      resetTimer();
    },
    [resetTimer]
  );

  const toggleFs = React.useCallback(() => {
    try {
      if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.();
      else void document.exitFullscreen?.();
    } catch {
      /* fullscreen unavailable — ignore */
    }
  }, []);

  /* 4-second auto-advance with pause/resume (hover or manual toggle). */
  React.useEffect(() => {
    /* Retire any pending timer FIRST. Without this, a manual navigation or
       hover change re-armed a second timeout next to the stale one, causing
       double/erratic advances (the reliability bug). */
    if (timeoutRef.current !== null) {
      if (autoOn && hover && !manualRef.current) {
        /* Pause only: bank the untouched remainder for a smooth resume. */
        remainingRef.current = Math.max(
          300,
          remainingRef.current - (Date.now() - startedAtRef.current)
        );
      }
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    manualRef.current = false;

    const canRun = autoOn && !hover && active < SLIDES.length - 1;
    if (canRun) {
      startedAtRef.current = Date.now();
      timeoutRef.current = window.setTimeout(() => {
        timeoutRef.current = null;
        remainingRef.current = AUTO_MS;
        setTimerKey((k) => k + 1);
        setDir(1);
        setActive((a) => (a < SLIDES.length - 1 ? a + 1 : a));
      }, remainingRef.current);
    } else if (!autoOn) {
      remainingRef.current = AUTO_MS;
    }
  }, [autoOn, hover, active, timerKey]);

  React.useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    },
    []
  );

  React.useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  /* Keyboard: Left/Right (+ Space, Home/End, F). Handled keys reset the timer. */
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
        case " ":
        case "Spacebar":
          e.preventDefault();
          go(activeRef.current + 1, 1);
          break;
        case "ArrowLeft":
          e.preventDefault();
          go(activeRef.current - 1, -1);
          break;
        case "Home":
          go(0, -1);
          break;
        case "End":
          go(SLIDES.length - 1, 1);
          break;
        case "f":
        case "F":
          toggleFs();
          resetTimer();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, toggleFs, resetTimer]);

  const nav = React.useMemo(() => ({ go, toggleFs }), [go, toggleFs]);
  const atEnd = active === SLIDES.length - 1;
  const timerPaused = hover || !autoOn || atEnd;
  const showTimer = autoOn && !atEnd;

  return (
    <PitchNavContext.Provider value={nav}>
      <style>{REVEAL_CSS}</style>

      {/* top: slide progress + 4s auto-advance fill */}
      <div className="fixed inset-x-0 top-[env(safe-area-inset-top)] z-40">
        <div className="h-1 w-full bg-[#E2E8F0]">
          <div
            className="h-full bg-[#2563EB] transition-[width] duration-500 ease-out"
            style={{ width: `${((active + 1) / SLIDES.length) * 100}%` }}
          />
        </div>
        <div className="h-[3px] w-full bg-transparent">
          {showTimer && (
            <div
              key={timerKey}
              className={`dv-timer h-full ${timerPaused ? "[animation-play-state:paused]" : ""}`}
              style={{ background: "linear-gradient(90deg, #0284C7, #2563EB)" }}
            />
          )}
        </div>
      </div>

      {/* slide stage */}
      <div
        id="pitch-root"
        className="relative h-[100svh] w-full overflow-hidden bg-[#F8FAFC] text-[#0F172A]"
        style={{ "--dir": dir } as React.CSSProperties}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        {/* ambient floating accents */}
        <div
          aria-hidden
          className="dv-float pointer-events-none absolute -left-24 top-16 h-80 w-80 rounded-full bg-[#2563EB]/10 blur-3xl"
        />
        <div
          aria-hidden
          className="dv-pulse pointer-events-none absolute -right-24 bottom-10 h-72 w-72 rounded-full bg-[#0284C7]/10 blur-3xl"
        />

        <div
          className="dv-rail flex h-full w-full transition-transform duration-700 ease-[cubic-bezier(0.22,0.7,0.2,1)]"
          style={{ transform: `translate3d(-${active * 100}%, 0, 0)` }}
        >
          {SLIDES.map((s, i) => (
            <section
              key={s.id}
              data-index={i}
              {...(i === active ? { "data-in": "true" } : {})}
              className="dv-slide-scroll relative h-full w-full shrink-0 overflow-y-auto overflow-x-hidden"
              aria-label={`Slide ${i + 1} of ${SLIDES.length}`}
            >
              <div className="dv-stage-pad mx-auto flex min-h-full w-full max-w-6xl flex-col [justify-content:safe_center] 2xl:max-w-7xl">
                {s.node}
              </div>
            </section>
          ))}
        </div>
      </div>

      {/* slide dots */}
      <div className="fixed bottom-[max(6.25rem,calc(env(safe-area-inset-bottom)+5.75rem))] left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-0.5 sm:gap-1.5">
        {SLIDES.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => go(i, i >= active ? 1 : -1)}
            aria-label={`Go to slide ${i + 1}`}
            title={`Slide ${i + 1}`}
            className="group flex h-8 items-center px-1"
          >
            <span
              className={`h-2 rounded-full transition-all duration-300 ${
                i === active ? "w-7 bg-[#2563EB]" : "w-2 bg-[#CBD5E1] group-hover:bg-[#94A3B8]"
              }`}
            />
          </button>
        ))}
      </div>

      {/* floating presentation controller */}
      <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-50 flex max-w-[calc(100vw-2rem)] flex-wrap items-center justify-end gap-1 rounded-full border border-[#E2E8F0] bg-white/90 px-2 py-2 shadow-[0_10px_30px_rgba(15,23,42,0.16)] backdrop-blur">
        <button
          type="button"
          onClick={() => go(active - 1, -1)}
          disabled={active === 0}
          title="Previous slide (←)"
          aria-label="Previous slide"
          className="flex h-10 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#EFF6FF] disabled:opacity-30 sm:px-3"
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden min-[420px]:inline">Prev</span>
        </button>
        <span className="px-0.5 text-xs font-semibold tabular-nums text-[#0F172A] sm:px-1">
          {active + 1} / {SLIDES.length}
        </span>
        {atEnd ? (
          <button
            type="button"
            onClick={() => go(0, -1)}
            title="Replay from slide 1"
            aria-label="Replay presentation"
            className="flex h-10 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-[#EFF6FF] sm:px-3"
          >
            <span className="hidden min-[420px]:inline">Replay</span>
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => go(active + 1, 1)}
            title="Next slide (→)"
            aria-label="Next slide"
            className="flex h-10 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#EFF6FF] sm:px-3"
          >
            <span className="hidden min-[420px]:inline">Next</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
        <span className="mx-1 h-5 w-px bg-[#E2E8F0]" />
        <button
          type="button"
          onClick={() => {
            setAutoOn((v) => !v);
            resetTimer();
          }}
          title={
            autoOn
              ? "Auto-advance ON (4s) — click to pause"
              : "Auto-advance OFF — click to enable (4s)"
          }
          aria-label="Toggle auto-advance"
          className={`flex h-10 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold transition-colors sm:px-3 ${
            autoOn
              ? "border-[#0284C7]/40 bg-[#F0F9FF] text-[#0284C7]"
              : "border-[#E2E8F0] bg-white text-[#94A3B8]"
          }`}
        >
          {autoOn ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span className="hidden min-[420px]:inline">Auto 4s ·</span>
          <span>{autoOn ? "ON" : "OFF"}</span>
        </button>
        <button
          type="button"
          onClick={toggleFs}
          title={fullscreen ? "Exit fullscreen" : "Enter fullscreen (F)"}
          aria-label="Toggle fullscreen"
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#0F172A] transition-colors hover:bg-[#EFF6FF]"
        >
          {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
        <a
          href="https://docvaultng.netlify.app"
          target="_blank"
          rel="noreferrer"
          title="Launch the live app"
          className="ml-1 hidden min-h-[2.5rem] items-center gap-1.5 rounded-full bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] sm:inline-flex"
        >
          Launch Live App <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </PitchNavContext.Provider>
  );
}
