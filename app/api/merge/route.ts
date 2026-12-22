import { NextResponse } from "next/server";
import { MergeRequestSchema } from "@/lib/types";
import { mergeReply } from "@/lib/pipeline";
import { clientIp, errorResponse, rateLimited } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (rateLimited(clientIp(req))) return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
  try {
    const { reply, brief } = MergeRequestSchema.parse(await req.json());
    return NextResponse.json(await mergeReply(brief, reply));
  } catch (err) {
    return errorResponse(err);
  }
}
