/**
 * Minimal Google Gemini client using the REST API with structured (JSON-schema)
 * output. The provider sits behind this single function so it can be swapped.
 * The API key is only ever read on the server.
 */

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

export class ModelUnavailableError extends Error {}

export function modelConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/**
 * Models tried in order. If one is overloaded (503), rate-limited (429) or not
 * available to this key (404), the next one is tried, so a busy model never
 * breaks the product. GEMINI_MODEL (if set) is tried first.
 */
export function modelChain(): string[] {
  const preferred = process.env.GEMINI_MODEL?.trim();
  const fallbacks = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-2.0-flash"];
  return [...new Set([preferred, ...fallbacks].filter((m): m is string => Boolean(m)))];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function generateJSON<T>(opts: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  timeoutMs?: number;
  /** Overall time budget across all models, so the user never waits too long. */
  budgetMs?: number;
}): Promise<T> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ModelUnavailableError("No GEMINI_API_KEY configured");
  const started = Date.now();
  const budget = opts.budgetMs ?? 45_000;
  const errors: string[] = [];

  for (const model of modelChain()) {
    // Two attempts per model: a short pause helps with momentary overload.
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = budget - (Date.now() - started);
      if (left < 3_000) throw new ModelUnavailableError(`Time budget used up. ${errors.join(" | ")}`);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), Math.min(opts.timeoutMs ?? 25_000, left));
      try {
        const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          signal: ctrl.signal,
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: opts.system }] },
            contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
            generationConfig: { temperature: 0.1, responseMimeType: "application/json", responseSchema: opts.schema },
          }),
        });
        if (!res.ok) {
          const body = (await res.text()).slice(0, 160);
          errors.push(`${model} ${res.status}`);
          // Key problems won't be fixed by another model: stop now.
          if (res.status === 400 && /api key|API_KEY/i.test(body)) throw new ModelUnavailableError(`Gemini ${res.status}: ${body}`);
          if (res.status === 401 || res.status === 403) throw new ModelUnavailableError(`Gemini ${res.status}: ${body}`);
          // 404 (model not available) or other 4xx: skip to the next model.
          if (res.status !== 429 && res.status < 500) break;
          // 429 / 5xx: pause, retry once, then move on.
          if (attempt === 0) await sleep(800);
          continue;
        }
        const data = await res.json();
        const text: string | undefined = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
        if (!text) {
          errors.push(`${model} empty`);
          break;
        }
        console.log(`[gemini] answered by ${model}`);
        return JSON.parse(text) as T;
      } catch (err) {
        if (err instanceof ModelUnavailableError) throw err;
        errors.push(`${model} ${err instanceof Error ? err.name : "error"}`);
        if (err instanceof SyntaxError) break; // bad JSON: try another model
      } finally {
        clearTimeout(timer);
      }
    }
  }
  throw new ModelUnavailableError(`All models failed: ${errors.join(" | ")}`);
}

// Gemini responseSchema uses an OpenAPI subset (upper-case types).
export const EXTRACTION_SCHEMA = {
  type: "OBJECT",
  properties: {
    projectType: { type: "STRING", enum: ["website", "mobile_app", "design", "marketing", "general"] },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          fieldId: { type: "STRING" },
          label: { type: "STRING" },
          value: { type: "STRING" },
          status: { type: "STRING", enum: ["confirmed", "unclear"] },
          quote: { type: "STRING" },
          reason: { type: "STRING" },
        },
        required: ["fieldId", "label", "value", "status", "quote"],
        propertyOrdering: ["fieldId", "label", "quote", "status", "value", "reason"],
      },
    },
    questions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { fieldId: { type: "STRING" }, question: { type: "STRING" } },
        required: ["fieldId", "question"],
      },
    },
  },
  required: ["projectType", "items", "questions"],
  propertyOrdering: ["projectType", "items", "questions"],
};

export const MERGE_SCHEMA = {
  type: "OBJECT",
  properties: {
    answers: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          fieldId: { type: "STRING" },
          quote: { type: "STRING" },
          status: { type: "STRING", enum: ["confirmed", "unclear"] },
          value: { type: "STRING" },
        },
        required: ["fieldId", "quote", "status", "value"],
        propertyOrdering: ["fieldId", "quote", "status", "value"],
      },
    },
  },
  required: ["answers"],
};
