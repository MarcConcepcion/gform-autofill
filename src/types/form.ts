export type QuestionType =
  | "short_text"
  | "paragraph"
  | "multiple_choice"
  | "dropdown"
  | "checkbox"
  | "linear_scale"
  | "mc_grid"
  | "checkbox_grid"
  | "date"
  | "time"
  | "file_upload"
  | "unknown";

export interface QuestionOption {
  label: string;
  isOther?: boolean;
  /** Section ID to jump to when this option is selected (-1 means submit form) */
  goToSectionId?: number | null;
}

export interface GridRow {
  entryId: string;
  label: string;
  required: boolean;
}

export interface ValidationRule {
  category: "number" | "text" | "length" | "regex" | "checkbox" | "unknown";
  ruleCode?: number;
  hint: string;
  args?: (string | number)[];
}

export interface FormQuestion {
  id: number;
  entryId: string | null; // null for grids (each grid row has its own entryId)
  title: string;
  description: string | null;
  type: QuestionType;
  rawTypeCode: number;
  required: boolean;
  options: QuestionOption[];
  gridRows?: GridRow[];
  scaleLabels?: { low?: string; high?: string };
  validation?: ValidationRule | null;
}

export interface FormSection {
  sectionIndex: number; // 0-based page index used in pageHistory
  sectionId: number | null;
  title: string;
  description: string | null;
  /** Default next section ID after this page (-1 = submit, null = next sequential page) */
  defaultNextSectionId: number | null;
  questions: FormQuestion[];
}

export interface ParsedGoogleForm {
  title: string;
  description: string | null;
  sourceUrl: string;
  submitUrl: string;
  fbzx: string | null;
  collectsEmailInput: boolean;
  warnings: string[];
  sections: FormSection[];
}

// --- Phase 2: Auto-Fill & Submission Types ---

export interface QuestionOverride {
  mode: "auto" | "fixed" | "skip";
  /** For text/MC/dropdown/linear_scale/date/time: string; for checkbox: string[] */
  fixedValue?: string | string[];
  /** For grids: map of row entryId -> selected column label(s) */
  gridValues?: Record<string, string | string[]>;
}

export interface SubmissionConfig {
  count: number;
  delayMs: number;
  emailDomain?: string;
  fixedEmail?: string;
  overrides?: Record<number, QuestionOverride>;
}

export interface SubmissionResult {
  index: number;
  success: boolean;
  status: number;
  pageHistory: number[];
  answers: Record<string, string | string[]>;
  error?: string;
}

export interface BatchSubmissionResponse {
  total: number;
  succeeded: number;
  failed: number;
  results: SubmissionResult[];
}
