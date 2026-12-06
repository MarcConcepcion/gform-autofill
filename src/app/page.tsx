"use client";

import { useCallback, useMemo, useState } from "react";
import { AuroraCanvas } from "@/components/AuroraCanvas";
import { LiquidGlassButton } from "@/components/LiquidGlassButton";
import { LiquidGlassIntro } from "@/components/LiquidGlassIntro";
import { SpotlightCard } from "@/components/SpotlightCard";
import type {
  BatchSubmissionResponse,
  FormQuestion,
  ParsedGoogleForm,
  QuestionOverride,
} from "@/types/form";

const QUESTION_TYPE_LABELS: Record<FormQuestion["type"], string> = {
  short_text: "Short Text",
  paragraph: "Paragraph",
  multiple_choice: "Multiple Choice",
  dropdown: "Dropdown",
  checkbox: "Checkboxes",
  linear_scale: "Linear Scale",
  mc_grid: "MC Grid",
  checkbox_grid: "Checkbox Grid",
  date: "Date",
  time: "Time",
  file_upload: "File Upload",
  unknown: "Unknown",
};

export default function HomePage() {
  const [introKey, setIntroKey] = useState(0);
  const [entered, setEntered] = useState(false);

  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<ParsedGoogleForm | null>(null);
  const [copiedSubmitUrl, setCopiedSubmitUrl] = useState(false);

  const handleRevealStart = useCallback(() => {
    setEntered(true);
  }, []);

  function handleReplayIntro() {
    setEntered(false);
    setIntroKey((k) => k + 1);
  }

  // Phase 2 state
  const [count, setCount] = useState(1);
  const [delayMs, setDelayMs] = useState(300);
  const [emailDomain, setEmailDomain] = useState("example.com");
  const [fixedEmail, setFixedEmail] = useState("");
  const [overrides, setOverrides] = useState<Record<number, QuestionOverride>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [batchResult, setBatchResult] = useState<BatchSubmissionResponse | null>(null);

  const formStats = useMemo(() => {
    if (!form) return null;
    const totalQuestions = form.sections.reduce(
      (sum, s) => sum + s.questions.length,
      0
    );
    const requiredQuestions = form.sections.reduce(
      (sum, s) => sum + s.questions.filter((q) => q.required).length,
      0
    );
    const overrideCount = Object.values(overrides).filter(
      (o) => o.mode !== "auto"
    ).length;
    return {
      sections: form.sections.length,
      totalQuestions,
      requiredQuestions,
      overrideCount,
    };
  }, [form, overrides]);

  async function handlePasteClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setUrl(text.trim());
      }
    } catch {
      // Clipboard permission may be unavailable; ignore gracefully
    }
  }

  async function handleCopySubmitUrl(target: string) {
    try {
      await navigator.clipboard.writeText(target);
      setCopiedSubmitUrl(true);
      setTimeout(() => setCopiedSubmitUrl(false), 1800);
    } catch {
      // Ignore if clipboard unavailable
    }
  }

  async function handleParse(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setForm(null);
    setOverrides({});
    setBatchResult(null);
    setSubmitError(null);

    try {
      const res = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong.");
      } else {
        setForm(data);
      }
    } catch {
      setError("Network error while contacting /api/parse.");
    } finally {
      setLoading(false);
    }
  }

  function updateOverride(questionId: number, patch: Partial<QuestionOverride>) {
    setOverrides((prev) => {
      const current = prev[questionId] ?? { mode: "auto" };
      return {
        ...prev,
        [questionId]: { ...current, ...patch },
      };
    });
  }

  async function handleSubmitBatch() {
    if (!form) return;
    setSubmitting(true);
    setSubmitError(null);
    setBatchResult(null);

    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          form,
          config: {
            count,
            delayMs,
            emailDomain,
            fixedEmail: fixedEmail.trim() || undefined,
            overrides,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Failed to submit responses.");
      } else {
        setBatchResult(data);
      }
    } catch {
      setSubmitError("Network error while contacting /api/submit.");
    } finally {
      setSubmitting(false);
    }
  }

  function renderFixedInput(q: FormQuestion) {
    const ov = overrides[q.id];
    if (ov?.mode !== "fixed") return null;

    if (
      q.type === "multiple_choice" ||
      q.type === "dropdown" ||
      q.type === "linear_scale"
    ) {
      const regularOpts = q.options.filter((o) => !o.isOther);
      const val = typeof ov.fixedValue === "string" ? ov.fixedValue : "";
      return (
        <select
          value={val}
          onChange={(e) => updateOverride(q.id, { fixedValue: e.target.value })}
          className="glass-input mt-3 w-full rounded-xl px-3.5 py-2 text-xs text-[#0b2434]"
        >
          <option value="">Select fixed option...</option>
          {regularOpts.map((opt, idx) => (
            <option key={idx} value={opt.label}>
              {opt.label}
            </option>
          ))}
        </select>
      );
    }

    if (q.type === "checkbox") {
      const regularOpts = q.options.filter((o) => !o.isOther);
      const selected = Array.isArray(ov.fixedValue) ? ov.fixedValue : [];
      return (
        <div className="mt-3 flex flex-wrap gap-2">
          {regularOpts.map((opt, idx) => {
            const checked = selected.includes(opt.label);
            return (
              <label
                key={idx}
                className={`group flex items-center gap-2 text-xs rounded-full px-3 py-1.5 cursor-pointer border transition-all duration-200 ${
                  checked
                    ? "bg-sky-600/20 border-sky-700/45 text-[#07263a] font-medium shadow-[0_0_16px_-4px_rgba(14,165,233,0.45)]"
                    : "bg-white/55 border-white/75 text-[#224457] hover:bg-white/80"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  className="accent-sky-700"
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [...selected, opt.label]
                      : selected.filter((s) => s !== opt.label);
                    updateOverride(q.id, { fixedValue: next });
                  }}
                />
                <span>{opt.label}</span>
              </label>
            );
          })}
        </div>
      );
    }

    if (q.type === "mc_grid" && q.gridRows) {
      const gridVals = ov.gridValues ?? {};
      return (
        <div className="mt-3 space-y-2 rounded-xl border border-white/60 bg-white/40 p-3">
          {q.gridRows.map((row) => (
            <div key={row.entryId} className="flex items-center gap-3 text-xs">
              <span className="text-[#163a4f] min-w-28 truncate font-medium">
                {row.label}
              </span>
              <select
                value={
                  typeof gridVals[row.entryId] === "string"
                    ? (gridVals[row.entryId] as string)
                    : ""
                }
                onChange={(e) =>
                  updateOverride(q.id, {
                    gridValues: { ...gridVals, [row.entryId]: e.target.value },
                  })
                }
                className="glass-input flex-1 rounded-lg px-2.5 py-1.5 text-xs text-[#0b2434]"
              >
                <option value="">Auto (Smart)</option>
                {q.options.map((opt, idx) => (
                  <option key={idx} value={opt.label}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      );
    }

    const inputType =
      q.type === "date" ? "date" : q.type === "time" ? "time" : "text";
    const val = typeof ov.fixedValue === "string" ? ov.fixedValue : "";
    return (
      <input
        type={inputType}
        placeholder="Enter fixed value..."
        value={val}
        onChange={(e) => updateOverride(q.id, { fixedValue: e.target.value })}
        className="glass-input mt-3 w-full rounded-xl px-3.5 py-2 text-xs text-[#0b2434] placeholder:text-[#4e7285]"
      />
    );
  }

  const successRate =
    batchResult && batchResult.total > 0
      ? Math.round((batchResult.succeeded / batchResult.total) * 100)
      : 0;

  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-10 sm:px-6 md:px-10 md:py-14">
      <AuroraCanvas />
      <LiquidGlassIntro key={introKey} onRevealStart={handleRevealStart} />

      <div className="relative z-10 mx-auto max-w-5xl space-y-8">
        {/* Top Live Status Pill + Header */}
        <header
          data-ready={entered ? "true" : "false"}
          className="glass-enter glass-enter-delay-1 space-y-4 text-center md:text-left"
        >
          <div className="inline-flex flex-wrap items-center justify-center gap-2.5 rounded-full border border-white/90 bg-white/75 px-3.5 py-1.5 text-xs font-medium text-[#0e3247] backdrop-blur-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_8px_22px_-8px_rgba(12,50,70,0.18)]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-600 shadow-[0_0_8px_#0284c7]" />
            </span>
            <span>Horizon Prism Engine</span>
            <span className="text-[#4e7a90]">•</span>
            <span className="text-[#0c4a6e] font-semibold">Branch-Aware Auto-Filler</span>
            <span className="text-[#4e7a90]">•</span>
            <button
              type="button"
              onClick={handleReplayIntro}
              title="Replay liquid glass intro transition"
              className="inline-flex items-center gap-1 rounded-full border border-sky-900/10 bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-[#0e4a67] transition hover:bg-white cursor-pointer"
            >
              <svg
                className="h-3 w-3"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
                />
              </svg>
              <span>Intro</span>
            </button>
          </div>

          <div className="space-y-2.5">
            <h1 className="font-display text-prismatic text-5xl font-normal tracking-tight sm:text-6xl md:text-[4.4rem] md:leading-[1.02]">
              Google Form <span className="italic">Auto-Filler</span>
            </h1>
            <p className="mx-auto max-w-2xl text-sm font-medium text-[#113347]/90 drop-shadow-[0_1px_12px_rgba(255,255,255,0.65)] sm:text-base md:mx-0">
              Drop any public Google Form link to decode its schema, follow conditional
              section branching, customize per-question overrides, and dispatch live
              batch submissions.
            </p>
          </div>
        </header>

        {/* Elevated Mirror-Glass Command Bar */}
        <div
          data-ready={entered ? "true" : "false"}
          className="glass-enter glass-enter-delay-2"
        >
        <SpotlightCard accent="cyan" className="p-2.5 sm:p-3">
          <form
            onSubmit={handleParse}
            className="flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <div className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[#1a5c78]">
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244"
                  />
                </svg>
              </div>
              <input
                type="url"
                required
                placeholder="https://docs.google.com/forms/d/e/.../viewform or https://forms.gle/..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="glass-input w-full rounded-2xl py-3.5 pl-10 pr-20 text-sm text-[#082233] placeholder:text-[#4e7285]"
              />
              <button
                type="button"
                onClick={handlePasteClipboard}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl border border-white/80 bg-white/65 px-2.5 py-1 text-[11px] font-semibold text-[#113d54] backdrop-blur-md transition hover:bg-white/95 hover:text-[#072233] cursor-pointer"
              >
                Paste
              </button>
            </div>

            <LiquidGlassButton
              type="submit"
              variant="cyan"
              loading={loading}
              className="min-w-[172px] py-3.5"
            >
              {!loading && (
                <svg
                  className="h-4 w-4 text-[#0c4a6e] transition-transform duration-300 group-hover:rotate-12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z"
                  />
                </svg>
              )}
              <span>{loading ? "Analyzing..." : "Analyze Form"}</span>
            </LiquidGlassButton>
          </form>
        </SpotlightCard>
        </div>

        {/* Liquid Glass Morphing Transition while Analyzing a Form */}
        {loading && (
          <section className="animate-reveal space-y-5" aria-live="polite">
            <SpotlightCard accent="cyan" className="p-6 sm:p-8">
              <div className="flex flex-col items-center justify-center gap-5 text-center sm:flex-row sm:text-left sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="liquid-portal-capsule flex h-14 w-14 shrink-0 items-center justify-center !rounded-2xl">
                    <span aria-hidden="true" className="liquid-portal-warp" />
                    <span aria-hidden="true" className="liquid-portal-sheen" />
                    <svg
                      className="relative z-10 h-6 w-6 animate-spin text-[#0c4a6e]"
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
                  <div className="space-y-1">
                    <h2 className="font-display text-2xl font-normal text-[#072233]">
                      Refracting <span className="italic">Form Schema</span>…
                    </h2>
                    <p className="text-xs text-[#214559]">
                      Parsing sections, conditional jumps, and field validation rules
                      through the prism lens.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="rounded-full border border-sky-600/25 bg-sky-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-sky-950">
                    Fetching HTML
                  </span>
                  <span className="rounded-full border border-white/80 bg-white/70 px-3 py-1 font-mono text-[11px] font-medium text-[#1b455b]">
                    Mapping Sections
                  </span>
                </div>
              </div>

              <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full border border-white/80 bg-white/45">
                <div className="liquid-skeleton h-full w-full rounded-full" />
              </div>
            </SpotlightCard>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[0, 1].map((idx) => (
                <SpotlightCard key={idx} accent="cyan" className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="liquid-skeleton h-4 w-2/5 rounded-full" />
                    <div className="liquid-skeleton h-5 w-16 rounded-full" />
                  </div>
                  <div className="liquid-skeleton h-3 w-4/5 rounded-full" />
                  <div className="flex gap-2 pt-1">
                    <div className="liquid-skeleton h-7 w-20 rounded-xl" />
                    <div className="liquid-skeleton h-7 w-24 rounded-xl" />
                    <div className="liquid-skeleton h-7 w-16 rounded-xl" />
                  </div>
                </SpotlightCard>
              ))}
            </div>
          </section>
        )}

        {/* Error Alert */}
        {error && (
          <SpotlightCard
            accent="rose"
            className="animate-reveal border-rose-400/60 bg-rose-50/70 p-4 text-sm text-rose-950"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-500/20 text-rose-700 text-xs font-bold">
                !
              </span>
              <div>
                <strong className="font-semibold text-rose-950">Parse Error:</strong>{" "}
                {error}
              </div>
            </div>
          </SpotlightCard>
        )}

        {/* Empty State: Floating Mirror-Glass 3D Tilt Capability Showcase */}
        {!form && !loading && (
          <section
            data-ready={entered ? "true" : "false"}
            className="glass-enter glass-enter-delay-3 grid grid-cols-1 gap-4 md:grid-cols-3 pt-2"
          >
            <SpotlightCard accent="cyan" tilt className="p-6">
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/80 bg-white/55 text-[#0e5a7a] shadow-[0_8px_20px_-6px_rgba(14,90,122,0.3)]">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                </svg>
              </div>
              <h2 className="text-base font-semibold text-[#082233]">
                Deep Schema Extraction
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#214559]">
                Automatically detects sections, grid matrices, linear scales, email
                collectors, and validation constraints from any public Google Form.
              </p>
            </SpotlightCard>

            <SpotlightCard accent="violet" tilt className="p-6">
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/80 bg-white/55 text-[#4c3a8a] shadow-[0_8px_20px_-6px_rgba(76,58,138,0.28)]">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                </svg>
              </div>
              <h2 className="text-base font-semibold text-[#082233]">
                Conditional Branching
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#214559]">
                Follows multi-page section jumps and builds valid page histories so
                complex branching forms submit cleanly without rejection.
              </p>
            </SpotlightCard>

            <SpotlightCard accent="emerald" tilt className="p-6">
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/80 bg-white/55 text-[#0f6853] shadow-[0_8px_20px_-6px_rgba(15,104,83,0.28)]">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                </svg>
              </div>
              <h2 className="text-base font-semibold text-[#082233]">
                Precision Batch Runner
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#214559]">
                Mix smart auto-generation with fixed or skipped overrides, configure
                pacing delays, and monitor every HTTP response in real time.
              </p>
            </SpotlightCard>
          </section>
        )}

        {/* Parsed Form Experience */}
        {form && formStats && (
          <div className="animate-reveal space-y-6">
            {/* Form Metadata & Telemetry Card */}
            <SpotlightCard accent="cyan" className="p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0e5a7a]">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-600" />
                    Parsed Form Schema
                  </div>
                  <h2 className="font-display text-3xl font-normal tracking-tight text-[#072233]">
                    {form.title}
                  </h2>
                  {form.description && (
                    <p className="text-sm text-[#1e4357] leading-relaxed">
                      {form.description}
                    </p>
                  )}
                </div>

                {/* Live Metric Pills */}
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-950">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                    {formStats.sections} Section{formStats.sections === 1 ? "" : "s"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-600/30 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-950">
                    {formStats.totalQuestions} Question{formStats.totalQuestions === 1 ? "" : "s"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-600/30 bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-950">
                    {formStats.requiredQuestions} Required
                  </span>
                  {formStats.overrideCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-600/35 bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-950">
                      {formStats.overrideCount} Custom Override{formStats.overrideCount === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
              </div>

              {/* Endpoint & Token Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-900/10 bg-white/80 px-3.5 py-2.5 text-xs text-[#23485c]">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                  <span className="font-mono text-[#0c2d40] truncate max-w-md sm:max-w-lg">
                    {form.submitUrl}
                  </span>
                  <span className="text-[#698fa3]">|</span>
                  <span className="font-mono text-[#23485c]">
                    fbzx: <span className="text-[#0c4a6e] font-semibold">{form.fbzx ?? "none"}</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopySubmitUrl(form.submitUrl)}
                  className="rounded-lg border border-white/80 bg-white/65 px-2.5 py-1 text-[11px] font-semibold text-[#0e3950] transition hover:bg-white cursor-pointer"
                >
                  {copiedSubmitUrl ? "Copied!" : "Copy Target"}
                </button>
              </div>

              {form.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-500/45 bg-amber-100/70 p-3.5 text-xs text-amber-950 space-y-1.5">
                  {form.warnings.map((w, i) => (
                    <p key={i} className="flex items-start gap-2">
                      <span className="text-amber-700 font-bold">⚠</span>
                      <span>{w}</span>
                    </p>
                  ))}
                </div>
              )}
            </SpotlightCard>

            {/* Phase 2: Auto-Fill Command Deck */}
            <SpotlightCard accent="emerald" className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-2 w-2 rounded-full bg-emerald-600 shadow-[0_0_8px_#059669]" />
                    <h3 className="font-display text-2xl font-normal tracking-tight text-[#072233]">
                      Auto-Fill &amp; <span className="italic">Batch Dispatch</span>
                    </h3>
                  </div>
                  <p className="text-xs text-[#214559]">
                    Generates validation-aware answers and traverses conditional section
                    branching automatically.
                  </p>
                </div>

                <LiquidGlassButton
                  type="button"
                  variant="emerald"
                  onClick={handleSubmitBatch}
                  loading={submitting}
                  className="min-w-[194px] py-3"
                >
                  {!submitting && (
                    <svg
                      className="h-4 w-4 text-[#065f46]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"
                      />
                    </svg>
                  )}
                  <span>
                    {submitting ? "Dispatching..." : `Run Auto-Fill (${count})`}
                  </span>
                </LiquidGlassButton>
              </div>

              {/* Config Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="submissions-input"
                      className="text-xs font-semibold text-[#13384d]"
                    >
                      Submissions (1–50)
                    </label>
                    <div className="flex gap-1">
                      {[1, 5, 10, 25].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setCount(preset)}
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono font-semibold transition cursor-pointer ${
                            count === preset
                              ? "bg-emerald-600/20 text-emerald-950 border border-emerald-600/45"
                              : "bg-white/50 text-[#2b5266] border border-white/70 hover:bg-white/85"
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    id="submissions-input"
                    type="number"
                    min={1}
                    max={50}
                    value={count}
                    onChange={(e) =>
                      setCount(Math.min(50, Math.max(1, Number(e.target.value) || 1)))
                    }
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-sm font-mono text-[#082233]"
                  />
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#13384d]">
                    Delay between runs (ms)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    step={100}
                    value={delayMs}
                    onChange={(e) =>
                      setDelayMs(Math.min(5000, Math.max(0, Number(e.target.value) || 0)))
                    }
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-sm font-mono text-[#082233]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#13384d]">
                    Fixed Responder Email (optional)
                  </span>
                  <input
                    type="email"
                    placeholder="you@gmail.com"
                    value={fixedEmail}
                    onChange={(e) => setFixedEmail(e.target.value)}
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-sm text-[#082233] placeholder:text-[#52778a]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#13384d]">
                    Random Email Domain
                  </span>
                  <input
                    type="text"
                    value={emailDomain}
                    disabled={Boolean(fixedEmail.trim())}
                    onChange={(e) => setEmailDomain(e.target.value)}
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-sm text-[#082233] disabled:opacity-45"
                  />
                </label>
              </div>

              {/* Active Submitting Progress Pulse */}
              {submitting && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium text-emerald-950">
                    <span>Executing batch pipeline...</span>
                    <span className="font-mono">
                      {count} run{count === 1 ? "" : "s"} • {delayMs}ms delay
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/50">
                    <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-sky-500 via-emerald-500 to-teal-400" />
                  </div>
                </div>
              )}

              {submitError && (
                <div className="rounded-xl border border-rose-400/60 bg-rose-50/75 p-3.5 text-xs text-rose-950">
                  <strong className="font-semibold">Submission Error:</strong>{" "}
                  {submitError}
                </div>
              )}

              {/* Live Batch Results */}
              {batchResult && (
                <div className="animate-reveal space-y-4 border-t border-white/50 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 text-sm">
                      <span className="font-semibold text-[#072233]">
                        Telemetry Results
                      </span>
                      <span className="rounded-full border border-emerald-600/35 bg-emerald-500/20 px-3 py-0.5 text-xs font-semibold text-emerald-950">
                        {batchResult.succeeded} Succeeded
                      </span>
                      {batchResult.failed > 0 && (
                        <span className="rounded-full border border-rose-500/40 bg-rose-500/20 px-3 py-0.5 text-xs font-semibold text-rose-950">
                          {batchResult.failed} Failed
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs font-medium text-[#1b455b]">
                      {successRate}% success rate
                    </span>
                  </div>

                  {/* Success-rate visual bar */}
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/55 border border-white/70">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-sky-500 to-teal-400 transition-all duration-700"
                      style={{ width: `${successRate}%` }}
                    />
                  </div>

                  <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1">
                    {batchResult.results.map((r) => (
                      <div
                        key={r.index}
                        className={`rounded-xl border p-3.5 text-xs space-y-2 transition-colors ${
                          r.success
                            ? "border-emerald-500/30 bg-white/82 hover:bg-white/95"
                            : "border-rose-400/45 bg-rose-50/90 hover:bg-rose-50"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                r.success ? "bg-emerald-600" : "bg-rose-600"
                              }`}
                            />
                            <span className="font-semibold text-[#072233]">
                              Submission #{r.index} —{" "}
                              {r.success ? "Recorded" : "Failed"}
                            </span>
                            <span className="rounded-md bg-white/75 border border-white px-1.5 py-0.5 font-mono text-[10px] text-[#143d52]">
                              HTTP {r.status}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-[#285066]">
                            Path: [{r.pageHistory.join(" → ")}]
                          </span>
                        </div>
                        {r.error && <p className="text-rose-800">{r.error}</p>}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 pt-1 text-[#264b60]">
                          {Object.entries(r.answers).map(([k, v]) => (
                            <p key={k} className="truncate">
                              <span className="text-[#09283b] font-semibold">{k}:</span>{" "}
                              {Array.isArray(v) ? v.join(", ") : v}
                            </p>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </SpotlightCard>

            {/* Sections & Per-Question Override Matrix */}
            <div className="space-y-5">
              {form.sections.map((section) => (
                <SpotlightCard
                  key={section.sectionIndex}
                  accent="cyan"
                  className="p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/50 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl border border-white/80 bg-white/60 font-mono text-xs font-bold text-[#0d435e]">
                        {section.sectionIndex + 1}
                      </span>
                      <h3 className="text-base font-semibold text-[#072233]">
                        {section.title}
                      </h3>
                    </div>
                    <span className="rounded-full border border-white/75 bg-white/50 px-2.5 py-1 font-mono text-[11px] text-[#244a5e]">
                      ID: {section.sectionId ?? "start"}
                    </span>
                  </div>

                  {section.questions.length === 0 ? (
                    <p className="text-xs text-[#3a6075] italic py-2">
                      No questions in this section.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {section.questions.map((q) => {
                        const mode = overrides[q.id]?.mode ?? "auto";
                        const canOverride =
                          q.type !== "file_upload" && q.type !== "unknown";

                        return (
                          <div
                            key={q.id}
                            className="group rounded-2xl border border-sky-900/10 bg-white/78 p-4 text-sm transition-all duration-200 hover:border-sky-500/30 hover:bg-white/95"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="space-y-1 min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-[#082233]">
                                    {q.title}
                                  </span>
                                  {q.required && (
                                    <span className="inline-flex items-center rounded-full border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-900">
                                      Required
                                    </span>
                                  )}
                                  <span className="rounded-full border border-white/80 bg-white/65 px-2.5 py-0.5 text-[11px] font-medium text-[#1e465c]">
                                    {QUESTION_TYPE_LABELS[q.type] ?? q.type}
                                  </span>
                                </div>

                                {q.validation && (
                                  <p className="text-xs font-medium text-amber-900">
                                    Validation: {q.validation.hint}
                                  </p>
                                )}
                              </div>

                              {/* Segmented Mode Control */}
                              {canOverride && (
                                <div className="inline-flex rounded-xl border border-sky-900/10 bg-sky-50/80 p-1">
                                  {(
                                    [
                                      { id: "auto", label: "Auto" },
                                      { id: "fixed", label: "Fixed" },
                                      ...(!q.required
                                        ? [{ id: "skip", label: "Skip" }]
                                        : []),
                                    ] as const
                                  ).map((opt) => {
                                    const active = mode === opt.id;
                                    return (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() =>
                                          updateOverride(q.id, {
                                            mode: opt.id as QuestionOverride["mode"],
                                          })
                                        }
                                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                                          active
                                            ? opt.id === "fixed"
                                              ? "bg-sky-600/20 text-sky-950 border border-sky-600/40"
                                              : opt.id === "skip"
                                              ? "bg-amber-500/25 text-amber-950 border border-amber-600/40"
                                              : "bg-white/95 text-[#072233] border border-white shadow-sm"
                                            : "border border-transparent text-[#335a70] hover:text-[#072233]"
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {q.options.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-1.5">
                                {q.options.map((opt, idx) => (
                                  <span
                                    key={idx}
                                    className="inline-flex items-center gap-1 rounded-lg border border-sky-900/10 bg-white/85 px-2.5 py-1 text-xs text-[#153b50] transition hover:bg-white"
                                  >
                                    <span>{opt.label}</span>
                                    {opt.goToSectionId !== null &&
                                      opt.goToSectionId !== undefined && (
                                        <span className="font-mono text-[10px] font-semibold text-sky-800">
                                          → sec:{opt.goToSectionId}
                                        </span>
                                      )}
                                  </span>
                                ))}
                              </div>
                            )}

                            {q.gridRows && (
                              <p className="mt-2.5 text-xs text-[#254b60]">
                                <span className="text-[#09283b] font-semibold">
                                  Grid Rows:
                                </span>{" "}
                                {q.gridRows.map((r) => r.label).join(", ")}
                              </p>
                            )}

                            {renderFixedInput(q)}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </SpotlightCard>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
