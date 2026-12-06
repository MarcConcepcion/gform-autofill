"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface LiquidGlassIntroProps {
  onRevealStart?: () => void;
  onComplete?: () => void;
}

const INTRO_STEPS = [
  "Aligning horizon optics…",
  "Calibrating prism glass…",
  "Refraction ready",
];

export function LiquidGlassIntro({
  onRevealStart,
  onComplete,
}: LiquidGlassIntroProps) {
  const [phase, setPhase] = useState<"active" | "exiting" | "done">("active");
  const [stepIndex, setStepIndex] = useState(0);
  const [progress, setProgress] = useState(24);
  const exitedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const onRevealStartRef = useRef(onRevealStart);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onRevealStartRef.current = onRevealStart;
    onCompleteRef.current = onComplete;
  }, [onRevealStart, onComplete]);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const triggerExit = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    clearAllTimers();
    setProgress(100);
    setStepIndex(2);
    setPhase("exiting");
    onRevealStartRef.current?.();

    const finishId = window.setTimeout(() => {
      setPhase("done");
      onCompleteRef.current?.();
    }, 740);
    timersRef.current.push(finishId);
  }, [clearAllTimers]);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReduced) {
      const immediateId = window.setTimeout(() => {
        exitedRef.current = true;
        setPhase("done");
        onRevealStartRef.current?.();
        onCompleteRef.current?.();
      }, 0);
      return () => window.clearTimeout(immediateId);
    }

    const t1 = window.setTimeout(() => {
      setStepIndex(1);
      setProgress(74);
    }, 360);

    const t2 = window.setTimeout(() => {
      setStepIndex(2);
      setProgress(100);
    }, 820);

    const t3 = window.setTimeout(() => {
      triggerExit();
    }, 1150);

    timersRef.current.push(t1, t2, t3);

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        triggerExit();
      }
    }

    window.addEventListener("keydown", onKeyDown);

    return () => {
      clearAllTimers();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [clearAllTimers, triggerExit]);

  if (phase === "done") return null;

  const isExiting = phase === "exiting";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Horizon Prism interface"
      data-exiting={isExiting ? "true" : "false"}
      onClick={triggerExit}
      className="liquid-intro-curtain fixed inset-0 z-50 flex flex-col items-center justify-center px-6 select-none cursor-pointer"
    >
      {/* Concentric horizon water-ripple rings around the mirror */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative flex items-center justify-center"
        style={{ perspective: "900px" }}
      >
        {!isExiting && (
          <>
            <span className="portal-ripple-ring translate-y-24" />
            <span
              className="portal-ripple-ring translate-y-24"
              style={{ animationDelay: "0.85s" }}
            />
            <span
              className="portal-ripple-ring translate-y-24"
              style={{ animationDelay: "1.7s" }}
            />
          </>
        )}

        {isExiting && <span className="intro-shockwave" />}

        {/* Tall vertical Mirror Portal echoing the horizon artwork */}
        <div
          data-exiting={isExiting ? "true" : "false"}
          className="liquid-portal-capsule flex w-60 flex-col items-center justify-between px-6 py-9 text-center sm:w-68 sm:py-11"
        >
          <span aria-hidden="true" className="liquid-portal-warp" />
          <span aria-hidden="true" className="liquid-portal-sheen" />

          {/* Top emblem */}
          <div className="relative z-10 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/90 bg-white/65 text-[#0c4a6e] shadow-[0_8px_20px_-6px_rgba(14,74,102,0.28)]">
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 3l2.4 6.2L21 12l-6.6 2.8L12 21l-2.4-6.2L3 12l6.6-2.8L12 3z"
              />
            </svg>
          </div>

          {/* Editorial Title */}
          <div className="relative z-10 my-6 space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#1a5c78]">
              Horizon Mirror UI
            </p>
            <h2 className="font-display text-prismatic text-4xl font-normal tracking-tight">
              Form<span className="italic">Pulse</span>
            </h2>
          </div>

          {/* Liquid progress bar + status */}
          <div className="relative z-10 w-full space-y-2.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full border border-white/80 bg-white/45 p-[1px]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400 transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="font-mono text-[11px] font-medium text-[#113d54]">
              {INTRO_STEPS[stepIndex]}
            </p>
          </div>
        </div>
      </div>

      <p
        className={`mt-8 text-xs font-medium text-[#1b4b63]/80 transition-opacity duration-300 ${
          isExiting ? "opacity-0" : "opacity-100"
        }`}
      >
        Click anywhere to enter
      </p>
    </div>
  );
}
