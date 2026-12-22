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

export async function generateJSON<T>(opts: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  timeoutMs?: number;
  retries?: number;
}): Promise<T> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ModelUnavailableError("No GEMINI_API_KEY configured");
  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const retries = opts.retries ?? 1;
  let lastErr: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 25_000);
    try {
      const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: opts.system }] },
          contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
            responseSchema: opts.schema,
          },
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        // 4xx other than rate limiting won't fix itself on retry
        if (res.status >= 400 && res.status < 500 && res.status !== 429) {
          throw new ModelUnavailableError(`Gemini ${res.status}: ${body.slice(0, 200)}`);
        }
        throw new Error(`Gemini ${res.status}: ${body.slice(0, 200)}`);
      }
      const data = await res.json();
      const text: string | undefined = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
      if (!text) throw new Error("Empty response from model");
      return JSON.parse(text) as T;
    } catch (err) {
      lastErr = err;
      if (err instanceof ModelUnavailableError) break;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new ModelUnavailableError(lastErr instanceof Error ? lastErr.message : String(lastErr));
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
