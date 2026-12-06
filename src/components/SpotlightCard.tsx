"use client";

import React, { useRef, useState } from "react";

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  accent?: "cyan" | "emerald" | "violet" | "amber" | "rose";
  tilt?: boolean;
}

const ACCENT_MAP: Record<
  NonNullable<SpotlightCardProps["accent"]>,
  { glow: string; border: string }
> = {
  cyan: {
    glow: "rgba(56, 189, 248, 0.13)",
    border: "rgba(125, 211, 252, 0.5)",
  },
  emerald: {
    glow: "rgba(16, 185, 129, 0.13)",
    border: "rgba(110, 231, 183, 0.5)",
  },
  violet: {
    glow: "rgba(168, 85, 247, 0.14)",
    border: "rgba(216, 180, 254, 0.5)",
  },
  amber: {
    glow: "rgba(245, 158, 11, 0.13)",
    border: "rgba(252, 211, 77, 0.48)",
  },
  rose: {
    glow: "rgba(244, 63, 94, 0.13)",
    border: "rgba(253, 164, 175, 0.48)",
  },
};

export function SpotlightCard({
  accent = "cyan",
  tilt = false,
  className = "",
  style,
  children,
  onMouseMove,
  onMouseLeave,
  ...props
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tiltTransform, setTiltTransform] = useState<string | undefined>(
    undefined
  );

  const colors = ACCENT_MAP[accent];

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = cardRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      el.style.setProperty("--sx", `${x}px`);
      el.style.setProperty("--sy", `${y}px`);

      if (tilt) {
        const rx = ((y / rect.height) - 0.5) * -5.5;
        const ry = ((x / rect.width) - 0.5) * 5.5;
        setTiltTransform(
          `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`
        );
      }
    }
    onMouseMove?.(e);
  }

  function handleMouseLeave(e: React.MouseEvent<HTMLDivElement>) {
    if (tilt) {
      setTiltTransform(undefined);
    }
    onMouseLeave?.(e);
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={
        {
          "--spotlight-color": colors.glow,
          "--spotlight-border": colors.border,
          transform: tiltTransform,
          ...style,
        } as React.CSSProperties
      }
      className={`spotlight-card ${className}`}
      {...props}
    >
      <div className="relative z-10">{children}</div>
    </div>
  );
}
