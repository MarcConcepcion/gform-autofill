import { NextResponse } from "next/server";
import { parseGoogleForm } from "@/lib/parseGoogleForm";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";

    if (!rawUrl) {
      return NextResponse.json(
        { error: "Please provide a Google Form URL." },
        { status: 400 }
      );
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      return NextResponse.json(
        { error: "Invalid URL format. Make sure it starts with https://" },
        { status: 400 }
      );
    }

    const allowedHosts = ["docs.google.com", "forms.gle"];
    if (!allowedHosts.includes(parsedUrl.hostname)) {
      return NextResponse.json(
        { error: "URL must be a Google Forms link (docs.google.com or forms.gle)." },
        { status: 400 }
      );
    }

    const parsedForm = await parseGoogleForm(parsedUrl.toString());
    return NextResponse.json(parsedForm);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to parse Google Form.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}