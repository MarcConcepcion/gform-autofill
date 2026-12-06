"use client";

import { useEffect, useRef } from "react";

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

export function AuroraCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgRef = useRef<HTMLDivElement | null>(null);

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
      y: height * 0.5,
      tx: width * 0.5,
      ty: height * 0.5,
      lastRippleAt: 0,
    };

    const ripples: Ripple[] = [];
    const moteCount = Math.min(38, Math.max(18, Math.floor(width / 36)));
    const motes: Mote[] = Array.from({ length: moteCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -Math.random() * 0.18 - 0.05,
      radius: Math.random() * 1.8 + 0.6,
      alpha: Math.random() * 0.35 + 0.12,
    }));

    function spawnRipple(x: number, y: number, strong = false) {
      if (ripples.length > 18) ripples.shift();
      ripples.push({
        x,
        y,
        r: strong ? 10 : 6,
        maxR: strong ? 190 : 120,
        alpha: strong ? 0.38 : 0.22,
      });
    }

    function onResize() {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }

    function onPointerMove(e: PointerEvent) {
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
      const now = performance.now();
      // Gently ripple the water surface in the lower half or on quick movement
      if (!prefersReduced && now - pointer.lastRippleAt > 240 && e.clientY > height * 0.45) {
        pointer.lastRippleAt = now;
        spawnRipple(e.clientX, e.clientY, false);
      }
    }

    function onPointerDown(e: PointerEvent) {
      if (!prefersReduced) {
        spawnRipple(e.clientX, e.clientY, true);
      }
    }

    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });

    let rafId = 0;

    function render() {
      if (!ctx) return;

      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;

      // Subtle parallax drift on the horizon mirror artwork
      if (bgRef.current && !prefersReduced) {
        const dx = ((pointer.x / width) - 0.5) * -18;
        const dy = ((pointer.y / height) - 0.5) * -12;
        bgRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.06)`;
      }

      ctx.clearRect(0, 0, width, height);

      // Soft sunlit prism caustic following cursor
      const sunGrad = ctx.createRadialGradient(
        pointer.x,
        pointer.y,
        0,
        pointer.x,
        pointer.y,
        240
      );
      sunGrad.addColorStop(0, "rgba(255, 255, 255, 0.16)");
      sunGrad.addColorStop(0.45, "rgba(186, 230, 253, 0.06)");
      sunGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 240, 0, Math.PI * 2);
      ctx.fill();

      // Concentric elliptical water ripples echoing the mirror portal
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 1.45;
        const progress = rp.r / rp.maxR;
        const alpha = rp.alpha * (1 - progress);

        if (progress >= 1 || alpha <= 0.005) {
          ripples.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(rp.x, rp.y);
        ctx.scale(1, 0.36); // Perspective foreshortening like real water ripples
        ctx.strokeStyle = `rgba(240, 252, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, rp.r, 0, Math.PI * 2);
        ctx.stroke();

        // Inner harmonic ring
        if (rp.r > 24) {
          ctx.strokeStyle = `rgba(186, 230, 253, ${(alpha * 0.55).toFixed(3)})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(0, 0, rp.r * 0.68, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Luminous drifting sunlit mist motes
      for (const m of motes) {
        if (!prefersReduced) {
          m.x += m.vx;
          m.y += m.vy;
          if (m.y < -10) {
            m.y = height + 10;
            m.x = Math.random() * width;
          }
          if (m.x < -10) m.x = width + 10;
          if (m.x > width + 10) m.x = -10;
        }
        ctx.fillStyle = `rgba(255, 255, 255, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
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
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return (
    <>
      {/* Shared SVG Glass Prism Warp + Chromatic RGB Dispersion Filter */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed h-0 w-0 overflow-hidden"
      >
        <defs>
          <filter
            id="prism-glass-warp"
            x="-20%"
            y="-20%"
            width="140%"
            height="140%"
            colorInterpolationFilters="sRGB"
          >
            {/* Organic curved-glass refraction field */}
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.015 0.036"
              numOctaves="2"
              seed="11"
              result="noise"
            />
            <feGaussianBlur in="noise" stdDeviation="1.5" result="softNoise" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="softNoise"
              scale="24"
              xChannelSelector="R"
              yChannelSelector="G"
              result="warped"
            />

            {/* Prism RGB chromatic dispersion split */}
            <feColorMatrix
              in="warped"
              type="matrix"
              values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="redOnly"
            />
            <feOffset in="redOnly" dx="-3.2" dy="-1.2" result="redShift" />

            <feColorMatrix
              in="warped"
              type="matrix"
              values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="greenOnly"
            />

            <feColorMatrix
              in="warped"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
              result="blueOnly"
            />
            <feOffset in="blueOnly" dx="3.2" dy="1.2" result="blueShift" />

            <feBlend in="redShift" in2="greenOnly" mode="screen" result="rg" />
            <feBlend in="rg" in2="blueShift" mode="screen" result="prismOut" />
          </filter>

          {/* Smooth Liquid Glass Optical Lens Filter for Cards */}
          <filter
            id="card-liquid-glass"
            x="-10%"
            y="-10%"
            width="120%"
            height="120%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.008 0.014"
              numOctaves="2"
              seed="3"
              result="cardNoise"
            />
            <feGaussianBlur in="cardNoise" stdDeviation="2.4" result="smoothCardNoise" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="smoothCardNoise"
              scale="14"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* Full-bleed Horizon Mirror Artwork with Live Parallax */}
      <div
        ref={bgRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat will-change-transform transition-transform duration-150 ease-out"
        style={{
          backgroundImage: "url('/bg-horizon.jpg')",
          transform: "scale(1.06)",
        }}
      />

      {/* Atmospheric sunlit veil for crisp contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 horizon-veil"
      />

      {/* Interactive water ripples & sunlit mist canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      />

      {/* Subtle organic grain */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 noise-overlay"
      />
    </>
  );
}
