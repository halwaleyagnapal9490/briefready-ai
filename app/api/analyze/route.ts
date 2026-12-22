import { NextResponse } from "next/server";
import { AnalyzeRequestSchema } from "@/lib/types";
import { analyze } from "@/lib/pipeline";
import { clientIp, errorResponse, rateLimited } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 60;

// Request text is processed in memory only: it is never stored or logged.
export async function POST(req: Request) {
  if (rateLimited(clientIp(req))) return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
  try {
    const { text, projectType } = AnalyzeRequestSchema.parse(await req.json());
    const brief = await analyze(text, projectType);
    return NextResponse.json(brief);
  } catch (err) {
    return errorResponse(err);
  }
}
