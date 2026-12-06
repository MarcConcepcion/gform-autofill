import type {
  FormQuestion,
  FormSection,
  ParsedGoogleForm,
  QuestionOption,
  QuestionOverride,
  SubmissionConfig,
  SubmissionResult,
  ValidationRule,
} from "@/types/form";

const SAMPLE_FIRST_NAMES = [
  "Alex",
  "Jordan",
  "Taylor",
  "Morgan",
  "Casey",
  "Riley",
  "Jamie",
  "Sam",
  "Drew",
  "Cameron",
];
const SAMPLE_LAST_NAMES = [
  "Smith",
  "Johnson",
  "Lee",
  "Patel",
  "Garcia",
  "Kim",
  "Brown",
  "Davis",
  "Wilson",
  "Martinez",
];
const SAMPLE_SHORT_RESPONSES = [
  "Great experience overall",
  "Works well for my needs",
  "Very helpful and clear",
  "No major issues noticed",
  "Would recommend to others",
];
const SAMPLE_PARAGRAPHS = [
  "Everything was straightforward and easy to follow. I appreciated the clear structure and fast response.",
  "Overall, the experience met my expectations. A few minor improvements could make it even better, but it works reliably.",
  "I found the process intuitive and well-organized. Looking forward to seeing future updates.",
];

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function randomInt(min: number, max: number): number {
  const low = Math.ceil(min);
  const high = Math.floor(max);
  if (high < low) return low;
  return Math.floor(Math.random() * (high - low + 1)) + low;
}

function randomEmail(domain = "example.com"): string {
  const first = pickRandom(SAMPLE_FIRST_NAMES).toLowerCase();
  const last = pickRandom(SAMPLE_LAST_NAMES).toLowerCase();
  const num = randomInt(10, 999);
  return `${first}.${last}${num}@${domain}`;
}

function generateNumberForRule(rule: ValidationRule): string {
  const args = (rule.args ?? []).map((a) => Number(a)).filter((n) => !Number.isNaN(n));
  const code = rule.ruleCode;

  // Google Forms number validation codes:
  // 1 = gt, 2 = gte, 3 = lt, 4 = lte, 5 = eq, 6 = neq, 7 = between, 8 = not between, 9 = is number, 10 = whole number
  if (code === 1 && args.length >= 1) return String(args[0] + randomInt(1, 10));
  if (code === 2 && args.length >= 1) return String(args[0] + randomInt(0, 10));
  if (code === 3 && args.length >= 1) return String(args[0] - randomInt(1, 10));
  if (code === 4 && args.length >= 1) return String(args[0] - randomInt(0, 10));
  if (code === 5 && args.length >= 1) return String(args[0]);
  if (code === 6 && args.length >= 1) return String(args[0] + 1);
  if (code === 7 && args.length >= 2) {
    return String(randomInt(Math.min(args[0], args[1]), Math.max(args[0], args[1])));
  }
  if (code === 8 && args.length >= 2) {
    return String(Math.max(args[0], args[1]) + randomInt(1, 10));
  }
  return String(randomInt(1, 100));
}

function generateTextForQuestion(question: FormQuestion, emailDomain?: string): string {
  const rule = question.validation;
  const titleLower = question.title.toLowerCase();

  if (rule) {
    if (rule.category === "number") {
      return generateNumberForRule(rule);
    }
    if (rule.category === "text") {
      if (rule.ruleCode === 102) return randomEmail(emailDomain);
      if (rule.ruleCode === 103) return `https://example.com/${randomInt(100, 999)}`;
      if (rule.ruleCode === 100 && rule.args?.[0]) {
        return `Sample response including ${String(rule.args[0])}`;
      }
      if (rule.ruleCode === 101 && rule.args?.[0]) {
        const forbidden = String(rule.args[0]).toLowerCase();
        const candidate = pickRandom(SAMPLE_SHORT_RESPONSES);
        return candidate.toLowerCase().includes(forbidden) ? "Valid response" : candidate;
      }
    }
    if (rule.category === "length") {
      const targetLen = Number(rule.args?.[0] ?? 10);
      if (rule.ruleCode === 202) {
        // Min length
        let base =
          question.type === "paragraph"
            ? pickRandom(SAMPLE_PARAGRAPHS)
            : pickRandom(SAMPLE_SHORT_RESPONSES);
        while (base.length < targetLen) {
          base += " " + pickRandom(SAMPLE_SHORT_RESPONSES);
        }
        return base;
      }
      if (rule.ruleCode === 203) {
        // Max length
        const base = pickRandom(SAMPLE_SHORT_RESPONSES);
        return base.slice(0, Math.max(1, targetLen));
      }
    }
    if (rule.category === "regex") {
      const pattern = String(rule.args?.[0] ?? "");
      if (pattern.includes("@")) return randomEmail(emailDomain);
      if (pattern.includes("\\d") || pattern.includes("[0-9]")) {
        return String(randomInt(1000, 9999));
      }
      return "Sample123";
    }
  }

  // Heuristic fallback based on question title
  if (titleLower.includes("email")) return randomEmail(emailDomain);
  if (titleLower.includes("name")) {
    return `${pickRandom(SAMPLE_FIRST_NAMES)} ${pickRandom(SAMPLE_LAST_NAMES)}`;
  }
  if (titleLower.includes("phone") || titleLower.includes("mobile")) {
    return `555-${randomInt(100, 999)}-${randomInt(1000, 9999)}`;
  }
  if (titleLower.includes("age")) return String(randomInt(18, 60));
  if (titleLower.includes("url") || titleLower.includes("website")) {
    return "https://example.com";
  }

  return question.type === "paragraph"
    ? pickRandom(SAMPLE_PARAGRAPHS)
    : pickRandom(SAMPLE_SHORT_RESPONSES);
}

function selectCheckboxOptions(
  options: QuestionOption[],
  validation?: ValidationRule | null
): QuestionOption[] {
  const regular = options.filter((o) => !o.isOther);
  const pool = regular.length > 0 ? regular : options;
  if (pool.length === 0) return [];

  let minSelect = 1;
  let maxSelect = Math.min(pool.length, 3);

  if (validation?.category === "checkbox") {
    const arg = Number(validation.args?.[0] ?? 1);
    if (validation.ruleCode === 200) {
      // At least N
      minSelect = Math.min(pool.length, Math.max(1, arg));
      maxSelect = Math.min(pool.length, Math.max(minSelect, minSelect + 1));
    } else if (validation.ruleCode === 201) {
      // At most N
      minSelect = 1;
      maxSelect = Math.min(pool.length, Math.max(1, arg));
    } else if (validation.ruleCode === 204) {
      // Exactly N
      minSelect = Math.min(pool.length, Math.max(1, arg));
      maxSelect = minSelect;
    }
  }

  const count = randomInt(minSelect, maxSelect);
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

function findSectionIndexById(
  sections: FormSection[],
  sectionId: number
): number | null {
  const idx = sections.findIndex((s) => s.sectionId === sectionId);
  return idx >= 0 ? idx : null;
}

export interface BuiltPayload {
  params: URLSearchParams;
  pageHistory: number[];
  answers: Record<string, string | string[]>;
}

export function buildSubmissionPayload(
  form: ParsedGoogleForm,
  config: SubmissionConfig
): BuiltPayload {
  const params = new URLSearchParams();
  const answers: Record<string, string | string[]> = {};
  const pageHistory: number[] = [];

  params.append("fvv", "1");
  if (form.fbzx) {
    params.append("fbzx", form.fbzx);
  }
  if (form.collectsEmailInput) {
    const email =
      config.fixedEmail && config.fixedEmail.trim()
        ? config.fixedEmail.trim()
        : randomEmail(config.emailDomain || "example.com");
    params.append("emailAddress", email);
    answers["emailAddress"] = email;
  }

  const visited = new Set<number>();
  let currentIdx: number | null = 0;

  while (currentIdx !== null && currentIdx >= 0 && currentIdx < form.sections.length) {
    if (visited.has(currentIdx)) break;
    visited.add(currentIdx);
    pageHistory.push(currentIdx);

    const section = form.sections[currentIdx];
    let branchTargetSectionId: number | null = null;

    for (const q of section.questions) {
      if (q.type === "file_upload" || q.type === "unknown") continue;

      const override: QuestionOverride | undefined = config.overrides?.[q.id];
      if (override?.mode === "skip" && !q.required) {
        continue;
      }

      // Grids have multiple entryIds (one per row)
      if (q.type === "mc_grid" || q.type === "checkbox_grid") {
        if (!q.gridRows || q.options.length === 0) continue;
        for (const row of q.gridRows) {
          const fixed = override?.mode === "fixed" ? override.gridValues?.[row.entryId] : undefined;
          if (q.type === "mc_grid") {
            const val =
              typeof fixed === "string" && fixed
                ? fixed
                : pickRandom(q.options).label;
            params.append(row.entryId, val);
            answers[`${q.title} [${row.label}]`] = val;
          } else {
            const vals = Array.isArray(fixed) && fixed.length > 0
              ? fixed
              : [pickRandom(q.options).label];
            for (const v of vals) {
              params.append(row.entryId, v);
            }
            answers[`${q.title} [${row.label}]`] = vals;
          }
        }
        continue;
      }

      if (!q.entryId) continue;

      // Fixed override
      if (override?.mode === "fixed" && override.fixedValue !== undefined) {
        if (q.type === "checkbox") {
          const vals = Array.isArray(override.fixedValue)
            ? override.fixedValue
            : [override.fixedValue];
          for (const v of vals) {
            params.append(q.entryId, v);
          }
          answers[q.title] = vals;
          continue;
        }

        const strVal = Array.isArray(override.fixedValue)
          ? override.fixedValue[0] ?? ""
          : override.fixedValue;

        if (q.type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(strVal)) {
          const [y, m, d] = strVal.split("-");
          params.append(`${q.entryId}_year`, y);
          params.append(`${q.entryId}_month`, String(Number(m)));
          params.append(`${q.entryId}_day`, String(Number(d)));
          answers[q.title] = strVal;
          continue;
        }

        if (q.type === "time" && /^\d{1,2}:\d{2}$/.test(strVal)) {
          const [h, min] = strVal.split(":");
          params.append(`${q.entryId}_hour`, h.padStart(2, "0"));
          params.append(`${q.entryId}_minute`, min.padStart(2, "0"));
          answers[q.title] = strVal;
          continue;
        }

        params.append(q.entryId, strVal);
        answers[q.title] = strVal;

        if (q.type === "multiple_choice" || q.type === "dropdown") {
          const matchedOpt = q.options.find((o) => o.label === strVal);
          if (matchedOpt?.goToSectionId !== null && matchedOpt?.goToSectionId !== undefined) {
            branchTargetSectionId = matchedOpt.goToSectionId;
          }
        }
        continue;
      }

      // Auto generation
      switch (q.type) {
        case "short_text":
        case "paragraph": {
          const text = generateTextForQuestion(q, config.emailDomain);
          params.append(q.entryId, text);
          answers[q.title] = text;
          break;
        }
        case "multiple_choice":
        case "dropdown": {
          const regularOpts = q.options.filter((o) => !o.isOther);
          const pool = regularOpts.length > 0 ? regularOpts : q.options;
          if (pool.length === 0) break;
          const chosen = pickRandom(pool);
          if (chosen.isOther) {
            params.append(q.entryId, "__other_option__");
            params.append(`${q.entryId}.other_option_response`, "Other response");
            answers[q.title] = "Other: Other response";
          } else {
            params.append(q.entryId, chosen.label);
            answers[q.title] = chosen.label;
          }
          if (chosen.goToSectionId !== null && chosen.goToSectionId !== undefined) {
            branchTargetSectionId = chosen.goToSectionId;
          }
          break;
        }
        case "checkbox": {
          const selected = selectCheckboxOptions(q.options, q.validation);
          const labels: string[] = [];
          for (const opt of selected) {
            if (opt.isOther) {
              params.append(q.entryId, "__other_option__");
              params.append(`${q.entryId}.other_option_response`, "Other response");
              labels.push("Other: Other response");
            } else {
              params.append(q.entryId, opt.label);
              labels.push(opt.label);
            }
          }
          answers[q.title] = labels;
          break;
        }
        case "linear_scale": {
          if (q.options.length === 0) break;
          const chosen = pickRandom(q.options);
          params.append(q.entryId, chosen.label);
          answers[q.title] = chosen.label;
          break;
        }
        case "date": {
          const year = randomInt(2020, 2026);
          const month = randomInt(1, 12);
          const day = randomInt(1, 28);
          params.append(`${q.entryId}_year`, String(year));
          params.append(`${q.entryId}_month`, String(month));
          params.append(`${q.entryId}_day`, String(day));
          answers[q.title] = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          break;
        }
        case "time": {
          const hour = String(randomInt(8, 18)).padStart(2, "0");
          const minute = String(pickRandom([0, 15, 30, 45])).padStart(2, "0");
          params.append(`${q.entryId}_hour`, hour);
          params.append(`${q.entryId}_minute`, minute);
          answers[q.title] = `${hour}:${minute}`;
          break;
        }
      }
    }

    // Determine next section
    const nextId =
      branchTargetSectionId !== null
        ? branchTargetSectionId
        : section.defaultNextSectionId;

    if (nextId === -1) {
      currentIdx = null;
    } else if (typeof nextId === "number") {
      currentIdx = findSectionIndexById(form.sections, nextId);
    } else {
      currentIdx = currentIdx + 1 < form.sections.length ? currentIdx + 1 : null;
    }
  }

  params.append("pageHistory", pageHistory.join(","));

  return { params, pageHistory, answers };
}

export async function submitOnce(
  form: ParsedGoogleForm,
  config: SubmissionConfig,
  index: number
): Promise<SubmissionResult> {
  const { params, pageHistory, answers } = buildSubmissionPayload(form, config);

  try {
    const res = await fetch(form.submitUrl, {
      method: "POST",
      redirect: "follow",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Origin: "https://docs.google.com",
        Referer: form.sourceUrl,
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
      },
      body: params.toString(),
    });

    const html = await res.text();
    const isRecorded =
      res.ok &&
      !res.url.includes("accounts.google.com") &&
      (html.includes("freebirdFormviewerViewResponseConfirmationMessage") ||
        html.includes("Your response has been recorded") ||
        !html.includes("freebirdFormviewerViewValidationError"));

    if (!isRecorded) {
      let errorMsg = `Submission rejected by Google Forms (HTTP ${res.status}). Check required/validation rules.`;
      if (res.url.includes("accounts.google.com")) {
        errorMsg = "Redirected to Google Sign-In.";
      } else if (res.status === 401) {
        errorMsg =
          "HTTP 401 Unauthorized: This form requires Google Sign-In (e.g., 'Limit to 1 response', 'Verified' email collection, domain restriction, or File Upload) and cannot be submitted anonymously.";
      }
      return {
        index,
        success: false,
        status: res.status,
        pageHistory,
        answers,
        error: errorMsg,
      };
    }

    return {
      index,
      success: true,
      status: res.status,
      pageHistory,
      answers,
    };
  } catch (err) {
    return {
      index,
      success: false,
      status: 0,
      pageHistory,
      answers,
      error: err instanceof Error ? err.message : "Network error during submission.",
    };
  }
}
