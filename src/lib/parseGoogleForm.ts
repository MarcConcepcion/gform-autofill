import * as cheerio from "cheerio";
import type {
  FormSection,
  GridRow,
  ParsedGoogleForm,
  QuestionOption,
  QuestionType,
  ValidationRule,
} from "@/types/form";

const TYPE_MAP: Record<number, QuestionType> = {
  0: "short_text",
  1: "paragraph",
  2: "multiple_choice",
  3: "dropdown",
  4: "checkbox",
  5: "linear_scale",
  9: "date",
  10: "time",
  13: "file_upload",
};

/**
 * Safely extracts the JSON array assigned to FB_PUBLIC_LOAD_DATA_
 * using bracket counting so strings containing "];" won't break parsing.
 */
function extractLoadDataArray(scriptContent: string): unknown[] | null {
  const marker = "FB_PUBLIC_LOAD_DATA_";
  const markerIdx = scriptContent.indexOf(marker);
  if (markerIdx === -1) return null;

  const startBracket = scriptContent.indexOf("[", markerIdx);
  if (startBracket === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startBracket; i < scriptContent.length; i++) {
    const ch = scriptContent[i];

    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\" && inString) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (ch === "[") depth++;
      else if (ch === "]") {
        depth--;
        if (depth === 0) {
          const jsonStr = scriptContent.slice(startBracket, i + 1);
          return JSON.parse(jsonStr) as unknown[];
        }
      }
    }
  }
  return null;
}

function parseValidationRule(rawEntry: unknown[]): ValidationRule | null {
  const rawValidations = rawEntry?.[4];
  if (!Array.isArray(rawValidations) || rawValidations.length === 0) return null;

  const rule = rawValidations[0];
  if (!Array.isArray(rule)) return null;

  const catCode = Number(rule[0]);
  const ruleCode = typeof rule[1] === "number" ? rule[1] : undefined;
  const args = Array.isArray(rule[2]) ? rule[2] : [];

  if (catCode === 1) {
    return {
      category: "number",
      ruleCode,
      args,
      hint: `Number validation (${args.join(", ") || "numeric required"})`,
    };
  }
  if (catCode === 2) {
    let hint = "Text validation";
    if (ruleCode === 102) hint = "Requires Email address";
    else if (ruleCode === 103) hint = "Requires URL";
    else if (ruleCode === 100) hint = `Must contain "${args[0] ?? ""}"`;
    else if (ruleCode === 101) hint = `Must NOT contain "${args[0] ?? ""}"`;
    return { category: "text", ruleCode, args, hint };
  }
  if (catCode === 3) {
    const mode = ruleCode === 202 ? "Min" : ruleCode === 203 ? "Max" : "Length";
    return {
      category: "length",
      ruleCode,
      args,
      hint: `${mode} length: ${args[0] ?? "?"} chars`,
    };
  }
  if (catCode === 4) {
    return {
      category: "regex",
      ruleCode,
      args,
      hint: `Regex pattern: ${args[0] ?? "custom"}`,
    };
  }
  if (catCode === 7) {
    return {
      category: "checkbox",
      ruleCode,
      args,
      hint: `Selection count rule (${args.join(", ")})`,
    };
  }

  return { category: "unknown", ruleCode, args, hint: "Custom validation" };
}

export async function parseGoogleForm(inputUrl: string): Promise<ParsedGoogleForm> {
  const response = await fetch(inputUrl, {
    method: "GET",
    redirect: "follow",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to load Google Form (HTTP ${response.status}).`);
  }

  const finalUrl = response.url;
  const html = await response.text();

  // Check if Google redirected to a login screen
  if (finalUrl.includes("accounts.google.com")) {
    throw new Error(
      "This form requires Google Sign-In. Only public forms without sign-in can be automated."
    );
  }

  const $ = cheerio.load(html);

  // Extract FB_PUBLIC_LOAD_DATA_ from <script> tags
  let loadData: unknown[] | null = null;
  $("script").each((_, el) => {
    const content = $(el).html();
    if (content && content.includes("FB_PUBLIC_LOAD_DATA_")) {
      loadData = extractLoadDataArray(content);
      return false; // break loop
    }
  });

  if (!loadData) {
    throw new Error(
      "Could not find form data. The form may be closed, private, or not a valid Google Form link."
    );
  }

  const formMeta: unknown[] = Array.isArray(loadData[1]) ? loadData[1] : [];
  const rawItems: unknown[] = Array.isArray(formMeta[1]) ? formMeta[1] : [];
  const formDescription = typeof formMeta[0] === "string" ? formMeta[0] : null;
  const formTitle =
    (typeof formMeta[8] === "string" && formMeta[8].trim()) ||
    $("title").text().replace(/\s*-\s*Google Forms\s*$/i, "").trim() ||
    "Untitled Google Form";

  const fbzx = $('input[name="fbzx"]').attr("value") ?? null;
  const collectsEmailInput = $('input[name="emailAddress"]').length > 0;

  // Build /formResponse URL
  const cleanUrl = finalUrl.split("?")[0];
  const submitUrl = cleanUrl.replace(/\/(viewform|formResponse)?$/, "/formResponse");

  const warnings: string[] = [];
  if (collectsEmailInput) {
    warnings.push(
      "This form collects an email address field (auto-filled with a placeholder email in Phase 2)."
    );
  }

  // Group items into sections (page 0 starts before any type 8 break)
  const sections: FormSection[] = [
    {
      sectionIndex: 0,
      sectionId: null,
      title: "Page 1",
      description: null,
      defaultNextSectionId: null,
      questions: [],
    },
  ];

  let currentSection = sections[0];
  let hasFileUpload = false;

  for (const rawItem of rawItems) {
    if (!Array.isArray(rawItem)) continue;

    const itemId = Number(rawItem[0]);
    const itemTitle = typeof rawItem[1] === "string" ? rawItem[1] : "Untitled";
    const itemDesc = typeof rawItem[2] === "string" ? rawItem[2] : null;
    const typeCode = Number(rawItem[3]);

    // Skip purely decorative items: 6 = Title/Desc block, 11 = Image, 12 = Video
    if (typeCode === 6 || typeCode === 11 || typeCode === 12) {
      continue;
    }

    // Section / Page Break (type 8)
    if (typeCode === 8) {
      const nextJump = typeof rawItem[5] === "number" ? rawItem[5] : null;
      // The previous section's default jump target is stored on the break or sequential
      const newSection: FormSection = {
        sectionIndex: sections.length,
        sectionId: itemId,
        title: itemTitle || `Page ${sections.length + 1}`,
        description: itemDesc,
        defaultNextSectionId: nextJump,
        questions: [],
      };
      sections.push(newSection);
      currentSection = newSection;
      continue;
    }

    const entries = Array.isArray(rawItem[4]) ? rawItem[4] : [];
    if (entries.length === 0) continue;

    // Grid question (type 7: Multiple Choice Grid or Checkbox Grid)
    if (typeCode === 7) {
      const firstRow = entries[0] as unknown[];
      const isCheckboxGrid =
        Array.isArray(firstRow?.[11]) && firstRow[11][0] === 1;

      const columnsRaw = Array.isArray(firstRow?.[1]) ? firstRow[1] : [];
      const options: QuestionOption[] = columnsRaw.map((col: unknown) => ({
        label: Array.isArray(col) ? String(col[0] ?? "") : String(col ?? ""),
      }));

      const gridRows: GridRow[] = entries.map((row: unknown) => {
        const r = row as unknown[];
        return {
          entryId: `entry.${r[0]}`,
          label: Array.isArray(r[3]) ? String(r[3][0] ?? "") : "Row",
          required: Boolean(r[2]),
        };
      });

      currentSection.questions.push({
        id: itemId,
        entryId: null,
        title: itemTitle,
        description: itemDesc,
        type: isCheckboxGrid ? "checkbox_grid" : "mc_grid",
        rawTypeCode: typeCode,
        required: gridRows.some((r) => r.required),
        options,
        gridRows,
      });
      continue;
    }

    // Standard single-entry question
    const mainEntry = entries[0] as unknown[];
    const entryId = `entry.${mainEntry[0]}`;
    const required = Boolean(mainEntry[2]);
    const mappedType: QuestionType = TYPE_MAP[typeCode] ?? "unknown";

    if (mappedType === "file_upload") {
      hasFileUpload = true;
    }

    // Parse options (for MC, Dropdown, Checkbox, Linear Scale)
    const rawOptions = Array.isArray(mainEntry[1]) ? mainEntry[1] : [];
    const options: QuestionOption[] = rawOptions.map((opt: unknown) => {
      const o = Array.isArray(opt) ? opt : [];
      const isOther = o[4] === 1;
      const goToSectionId = typeof o[2] === "number" ? o[2] : null;
      return {
        label: isOther ? "Other" : String(o[0] ?? ""),
        isOther,
        goToSectionId,
      };
    });

    // Linear scale endpoint labels (if type 5)
    let scaleLabels: { low?: string; high?: string } | undefined;
    if (mappedType === "linear_scale" && Array.isArray(mainEntry[3])) {
      scaleLabels = {
        low: mainEntry[3][0] ? String(mainEntry[3][0]) : undefined,
        high: mainEntry[3][1] ? String(mainEntry[3][1]) : undefined,
      };
    }

    const validation = parseValidationRule(mainEntry);

    currentSection.questions.push({
      id: itemId,
      entryId,
      title: itemTitle,
      description: itemDesc,
      type: mappedType,
      rawTypeCode: typeCode,
      required,
      options,
      scaleLabels,
      validation,
    });
  }

  if (hasFileUpload) {
    warnings.push(
      "This form contains a File Upload question. File uploads require Google Sign-In and cannot be submitted automatically."
    );
  }

  return {
    title: formTitle,
    description: formDescription,
    sourceUrl: finalUrl,
    submitUrl,
    fbzx,
    collectsEmailInput,
    warnings,
    sections,
  };
}