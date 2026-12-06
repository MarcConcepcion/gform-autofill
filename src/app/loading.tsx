export default function Loading() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-12">
      {/* Self-contained SVG optical prism filter for route-level loading */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed h-0 w-0 overflow-hidden"
      >
        <defs>
          <filter
            id="route-prism-warp"
            x="-20%"
            y="-20%"
            width="140%"
            height="140%"
            colorInterpolationFilters="sRGB"
          >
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
              scale="20"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* Horizon background & sunlit mist veil */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat scale-105"
        style={{ backgroundImage: "url('/bg-horizon.jpg')" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 horizon-veil"
      />

      {/* Centered Liquid Glass Mirror Loader */}
      <div
        role="status"
        aria-live="polite"
        className="relative z-10 flex flex-col items-center justify-center"
        style={{ perspective: "900px" }}
      >
        <span aria-hidden="true" className="portal-ripple-ring translate-y-24" />
        <span
          aria-hidden="true"
          className="portal-ripple-ring translate-y-24"
          style={{ animationDelay: "1.1s" }}
        />

        <div className="liquid-portal-capsule flex w-60 flex-col items-center justify-between px-6 py-10 text-center sm:w-68">
          <span
            aria-hidden="true"
            className="absolute -inset-2.5 -z-10 backdrop-blur-md"
            style={{ filter: "url(#route-prism-warp)" }}
          />
          <span aria-hidden="true" className="liquid-portal-sheen" />

          <div className="relative z-10 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/90 bg-white/65 text-[#0c4a6e] shadow-[0_8px_20px_-6px_rgba(14,74,102,0.28)]">
            <svg
              className="h-5 w-5 animate-spin"
              viewBox="0 0 24 24"
              fill="none"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="2.5"
              />
              <path
                className="opacity-95"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"
              />
            </svg>
          </div>

          <div className="relative z-10 my-6 space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#1a5c78]">
              Loading Workspace
            </p>
            <h1 className="font-display text-prismatic text-4xl font-normal tracking-tight">
              Form<span className="italic">Pulse</span>
            </h1>
          </div>

          <div className="relative z-10 w-full space-y-2">
            <div className="h-1.5 w-full overflow-hidden rounded-full border border-white/80 bg-white/45">
              <div className="liquid-skeleton h-full w-full rounded-full" />
            </div>
            <p className="font-mono text-[11px] font-medium text-[#113d54]">
              Refracting horizon glass…
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
