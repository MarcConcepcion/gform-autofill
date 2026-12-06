import { NextResponse } from "next/server";
import { submitOnce } from "@/lib/generateSubmission";
import type {
  BatchSubmissionResponse,
  ParsedGoogleForm,
  SubmissionConfig,
  SubmissionResult,
} from "@/types/form";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const form = body?.form as ParsedGoogleForm | undefined;
    const rawConfig = (body?.config ?? {}) as Partial<SubmissionConfig>;

    if (!form || !form.submitUrl || !Array.isArray(form.sections)) {
      return NextResponse.json(
        { error: "Invalid parsed form payload." },
        { status: 400 }
      );
    }

    let submitUrl: URL;
    try {
      submitUrl = new URL(form.submitUrl);
    } catch {
      return NextResponse.json(
        { error: "Invalid form submitUrl." },
        { status: 400 }
      );
    }

    if (
      submitUrl.protocol !== "https:" ||
      submitUrl.hostname !== "docs.google.com" ||
      !submitUrl.pathname.endsWith("/formResponse")
    ) {
      return NextResponse.json(
        { error: "submitUrl must be a valid Google Forms /formResponse endpoint." },
        { status: 400 }
      );
    }

    const count = Math.min(50, Math.max(1, Number(rawConfig.count) || 1));
    const delayMs = Math.min(5000, Math.max(0, Number(rawConfig.delayMs) || 300));

    const config: SubmissionConfig = {
      count,
      delayMs,
      emailDomain:
        typeof rawConfig.emailDomain === "string" && rawConfig.emailDomain.trim()
          ? rawConfig.emailDomain.trim()
          : "example.com",
      fixedEmail:
        typeof rawConfig.fixedEmail === "string" && rawConfig.fixedEmail.trim()
          ? rawConfig.fixedEmail.trim()
          : undefined,
      overrides: rawConfig.overrides ?? {},
    };

    const results: SubmissionResult[] = [];
    for (let i = 0; i < count; i++) {
      const result = await submitOnce(form, config, i + 1);
      results.push(result);
      if (i < count - 1 && delayMs > 0) {
        await sleep(delayMs);
      }
    }

    const succeeded = results.filter((r) => r.success).length;
    const response: BatchSubmissionResponse = {
      total: results.length,
      succeeded,
      failed: results.length - succeeded,
      results,
    };

    return NextResponse.json(response);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to submit form responses.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
