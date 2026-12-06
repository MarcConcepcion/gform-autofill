"use client";

import { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  hue: number;
}

export function AuroraCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const pointer = {
      x: width * 0.5,
      y: height * 0.3,
      tx: width * 0.5,
      ty: height * 0.3,
      active: false,
    };

    const particleCount = Math.min(54, Math.max(24, Math.floor(width / 28)));
    const particles: Particle[] = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.34,
      vy: (Math.random() - 0.5) * 0.34,
      radius: Math.random() * 1.6 + 0.6,
      alpha: Math.random() * 0.45 + 0.15,
      hue: [192, 228, 272, 162][Math.floor(Math.random() * 4)],
    }));

    const orbs = [
      { bx: 0.2, by: 0.22, r: 0.42, color: "56, 189, 248", speed: 0.00045, phase: 0 },
      { bx: 0.78, by: 0.18, r: 0.45, color: "139, 92, 246", speed: 0.00038, phase: 2.1 },
      { bx: 0.52, by: 0.78, r: 0.44, color: "16, 185, 129", speed: 0.00032, phase: 4.3 },
      { bx: 0.85, by: 0.72, r: 0.36, color: "217, 70, 239", speed: 0.00041, phase: 1.2 },
    ];

    function onResize() {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }

    function onPointerMove(e: PointerEvent) {
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
      pointer.active = true;
    }

    function onPointerLeave() {
      pointer.active = false;
    }

    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);

    let rafId = 0;

    function render(now: number) {
      if (!ctx) return;

      // Smoothly ease cursor position
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;

      ctx.clearRect(0, 0, width, height);

      // Draw volumetric aurora orbs
      ctx.globalCompositeOperation = "lighter";
      const minDim = Math.min(width, height);

      for (const orb of orbs) {
        const ox =
          width * orb.bx +
          Math.sin(now * orb.speed + orb.phase) * width * 0.09;
        const oy =
          height * orb.by +
          Math.cos(now * orb.speed * 1.15 + orb.phase) * height * 0.08;
        const radius = minDim * orb.r;

        const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, radius);
        grad.addColorStop(0, `rgba(${orb.color}, 0.14)`);
        grad.addColorStop(0.45, `rgba(${orb.color}, 0.055)`);
        grad.addColorStop(1, `rgba(${orb.color}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ox, oy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live cursor-following prismatic aura
      const cursorRadius = Math.min(340, minDim * 0.42);
      const cursorGrad = ctx.createRadialGradient(
        pointer.x,
        pointer.y,
        0,
        pointer.x,
        pointer.y,
        cursorRadius
      );
      cursorGrad.addColorStop(0, "rgba(125, 211, 252, 0.11)");
      cursorGrad.addColorStop(0.5, "rgba(167, 139, 250, 0.045)");
      cursorGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = cursorGrad;
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, cursorRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalCompositeOperation = "source-over";

      // Interactive starlight constellation particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReduced) {
          p.x += p.vx;
          p.y += p.vy;

          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;
          if (p.y < -10) p.y = height + 10;
          if (p.y > height + 10) p.y = -10;
        }

        const dx = pointer.x - p.x;
        const dy = pointer.y - p.y;
        const dist = Math.hypot(dx, dy);

        if (pointer.active && dist < 170 && dist > 1) {
          // Gentle magnetic attraction & connection beam
          if (!prefersReduced) {
            p.x += (dx / dist) * 0.18;
            p.y += (dy / dist) * 0.18;
          }
          const lineAlpha = (1 - dist / 170) * 0.24;
          ctx.strokeStyle = `hsla(${p.hue}, 92%, 76%, ${lineAlpha})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(pointer.x, pointer.y);
          ctx.stroke();
        }

        const boost = dist < 170 ? (1 - dist / 170) * 0.45 : 0;
        ctx.fillStyle = `hsla(${p.hue}, 95%, 82%, ${Math.min(0.95, p.alpha + boost)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + boost * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(render);
      }
    }

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  return (
    <>
      {/* Shared SVG Optical Refraction Filter for Warped Liquid Glass Buttons */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed h-0 w-0 overflow-hidden"
      >
        <defs>
          <filter
            id="liquid-glass-warp"
            x="-15%"
            y="-15%"
            width="130%"
            height="130%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.016 0.042"
              numOctaves="2"
              seed="7"
              result="warpNoise"
            />
            <feGaussianBlur
              in="warpNoise"
              stdDeviation="1.4"
              result="softNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="softNoise"
              scale="18"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* Live volumetric aurora & particle canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      />
      {/* Architectural dot grid + subtle grain */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-grid-pattern"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 noise-overlay"
      />
    </>
  );
}
