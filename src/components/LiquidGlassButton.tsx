"use client";

import React, { useRef, useState } from "react";

export type LiquidGlassVariant = "cyan" | "emerald" | "violet" | "ghost";

interface LiquidGlassButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: LiquidGlassVariant;
  loading?: boolean;
  magnetic?: boolean;
}

export function LiquidGlassButton({
  variant = "cyan",
  loading = false,
  magnetic = true,
  className = "",
  children,
  disabled,
  onMouseMove,
  onMouseLeave,
  ...props
}: LiquidGlassButtonProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const isDisabled = Boolean(disabled || loading);

  function handleMouseMove(e: React.MouseEvent<HTMLButtonElement>) {
    const el = btnRef.current;
    if (el && !isDisabled) {
      const rect = el.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      el.style.setProperty("--mx", `${relX}px`);
      el.style.setProperty("--my", `${relY}px`);

      if (magnetic) {
        const dx = (relX / rect.width - 0.5) * 9;
        const dy = (relY / rect.height - 0.5) * 6.5;
        setOffset({ x: dx, y: dy });
      }
    }
    onMouseMove?.(e);
  }

  function handleMouseLeave(e: React.MouseEvent<HTMLButtonElement>) {
    setOffset({ x: 0, y: 0 });
    onMouseLeave?.(e);
  }

  return (
    <button
      ref={btnRef}
      disabled={isDisabled}
      data-variant={variant}
      data-loading={loading ? "true" : "false"}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform:
          !isDisabled && (offset.x !== 0 || offset.y !== 0)
            ? `translate3d(${offset.x}px, ${offset.y}px, 0)`
            : undefined,
      }}
      className={`liquid-glass-btn group inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold tracking-tight text-[#072233] cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/80 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      {...props}
    >
      {/* Hover-activated SVG Glass Prism Warp + RGB Dispersion Layer */}
      <span aria-hidden="true" className="liquid-glass-warp" />
      {/* Sweeping spectral prism glare */}
      <span aria-hidden="true" className="liquid-glass-sheen" />

      <span className="relative z-10 inline-flex items-center justify-center gap-2 drop-shadow-[0_1px_8px_rgba(255,255,255,0.65)]">
        {loading && (
          <svg
            className="h-4 w-4 animate-spin text-[#0a3147]"
            viewBox="0 0 24 24"
            fill="none"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="3"
            />
            <path
              className="opacity-95"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"
            />
          </svg>
        )}
        {children}
      </span>
    </button>
  );
}
