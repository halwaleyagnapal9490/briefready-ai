import { describe, it, expect, vi, afterEach } from "vitest";
import { analyze, mergeReply } from "@/lib/pipeline";
import { redact } from "@/lib/rules";
import { SAMPLES } from "@/lib/samples";

afterEach(() => { vi.unstubAllGlobals(); delete process.env.GEMINI_API_KEY; });

const bakery = SAMPLES[0];

describe("rules-only mode (no API key)", () => {
  it("still produces a verified brief with missing items", async () => {
    const b = await analyze(bakery.text);
    expect(b.mode).toBe("rules");
    expect(b.projectType).toBe("website");
    // every confirmed/unclear item quotes the original exactly
    for (const i of b.items.filter((i) => i.status !== "missing")) expect(b.original.slice(i.span!.start, i.span!.end)).toBe(i.quote);
    // missing items never carry a value
    for (const i of b.items.filter((i) => i.status === "missing")) expect(i.value).toBe("To be confirmed");
    expect(b.items.find((i) => i.fieldId === "deadline")?.status).toBe("unclear");
    expect(b.items.find((i) => i.fieldId === "pages")?.status).toBe("missing");
    expect(b.questions.length).toBeGreaterThan(3);
  });
  it("handles negation in client replies", async () => {
    const b = await analyze(bakery.text);
    const m = await mergeReply(b, "No online payment please, just WhatsApp orders.");
    const pay = m.items.find((i) => i.fieldId === "transactions")!;
    expect(pay.value).toMatch(/no online payments/i);
    expect(pay.source).toBe("reply");
  });
});

describe("AI mode with a model that hallucinates", () => {
  it("rejects the invented item and keeps the real ones", async () => {
    process.env.GEMINI_API_KEY = "test";
    const fake = {
      projectType: "website",
      items: [
        { fieldId: "deliverable", label: "Deliverable", value: "Website", status: "confirmed", quote: "website" },
        { fieldId: "transactions", label: "Payments", value: "Online payments via Razorpay", status: "confirmed", quote: "pay online with Razorpay" },
        { fieldId: "budget", label: "Budget", value: "About ₹25,000", status: "confirmed", quote: "Budget around ₹25k" },
        { fieldId: "deadline", label: "Deadline", value: "Within 1 week", status: "confirmed", quote: "quickly" },
      ],
      questions: [{ fieldId: "pages", question: "Which pages do you need?" }],
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(fake) }] } }] }), { status: 200 })));
    const b = await analyze(bakery.text);
    expect(b.mode).toBe("ai");
    expect(b.stats.dropped).toBe(1); // the Razorpay invention
    expect(b.items.find((i) => i.fieldId === "transactions")?.status).toBe("missing");
    expect(b.items.find((i) => i.fieldId === "deadline")?.status).toBe("unclear"); // "1 week" not in quote
    expect(b.items.find((i) => i.fieldId === "budget")?.status).toBe("confirmed");
  });
  it("marks a vague deadline as Unclear even if the model skips it", async () => {
    process.env.GEMINI_API_KEY = "test";
    const fake = { projectType: "website", items: [{ fieldId: "deliverable", label: "Deliverable", value: "A website", status: "confirmed", quote: "a modern website" }], questions: [] };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(fake) }] } }] }), { status: 200 })));
    const b = await analyze(bakery.text);
    const deadline = b.items.find((i) => i.fieldId === "deadline")!;
    expect(deadline.status).toBe("unclear");
    expect(deadline.quote).toBe("quickly");
    expect(b.items.find((i) => i.fieldId === "style")?.status).toBe("unclear");
  });
  it("falls back to rules when the model errors", async () => {
    process.env.GEMINI_API_KEY = "test";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("quota exceeded", { status: 403 })));
    const b = await analyze(bakery.text);
    expect(b.mode).toBe("rules");
    expect(b.modeNote).toMatch(/unavailable/);
  });
});

describe("model fallback", () => {
  it("moves to the next Gemini model when one is overloaded (503)", async () => {
    process.env.GEMINI_API_KEY = "test";
    const ok = { projectType: "website", items: [{ fieldId: "deliverable", label: "Deliverable", value: "Website", status: "confirmed", quote: "website" }], questions: [] };
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      calls.push(url);
      if (url.includes("gemini-flash-latest")) return new Response('{"error":{"code":503,"message":"high demand"}}', { status: 503 });
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(ok) }] } }] }), { status: 200 });
    }));
    const b = await analyze(bakery.text);
    expect(b.mode).toBe("ai");
    expect(calls.some((u) => u.includes("gemini-2.5-flash"))).toBe(true);
  });
});

describe("privacy", () => {
  it("masks emails and phone numbers without changing length", () => {
    const t = "Mail me at raj@example.com or call +91 98765 43210 today";
    const r = redact(t);
    expect(r.text).not.toContain("raj@example.com");
    expect(r.text).not.toContain("98765");
    expect(r.text.length).toBe(t.length);
    expect(r.count).toBe(2);
  });
});
