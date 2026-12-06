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
    glow: "rgba(255, 255, 255, 0.34)",
    border: "rgba(255, 255, 255, 0.95)",
  },
  emerald: {
    glow: "rgba(167, 243, 208, 0.28)",
    border: "rgba(110, 231, 183, 0.9)",
  },
  violet: {
    glow: "rgba(221, 214, 254, 0.28)",
    border: "rgba(196, 181, 253, 0.9)",
  },
  amber: {
    glow: "rgba(254, 243, 199, 0.32)",
    border: "rgba(252, 211, 77, 0.9)",
  },
  rose: {
    glow: "rgba(254, 205, 211, 0.3)",
    border: "rgba(251, 113, 133, 0.88)",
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
        const rx = (y / rect.height - 0.5) * -5.5;
        const ry = (x / rect.width - 0.5) * 5.5;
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
      {/* Liquid glass optical refraction & morphing caustic layers */}
      <span aria-hidden="true" className="spotlight-card-warp" />
      <span aria-hidden="true" className="spotlight-card-caustic" />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
