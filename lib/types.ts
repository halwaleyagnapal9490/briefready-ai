import { z } from "zod";

export const STATUSES = ["confirmed", "unclear", "missing"] as const;
export type Status = (typeof STATUSES)[number];

export const PROJECT_TYPES = ["website", "mobile_app", "design", "marketing", "general"] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

/** Where an item's evidence came from. */
export type Source = "request" | "reply" | "user";

export interface Span {
  start: number;
  end: number;
}

export interface BriefItem {
  id: string;
  /** Checklist field this item answers, or "other" for extra stated details. */
  fieldId: string;
  /** Human label, e.g. "Deadline". */
  label: string;
  /** Value shown in the brief. Always "To be confirmed" when status is missing. */
  value: string;
  status: Status;
  /** Exact phrase from the source text that supports this item. */
  quote?: string;
  /** Character offsets of the quote in the source text. */
  span?: Span;
  source: Source;
  /** Why the item is unclear / missing / was downgraded. */
  reason?: string;
  /** True once the user has changed this item by hand. */
  edited?: boolean;
  /** For items answered by a client reply: index into brief.replies. */
  replyIndex?: number;
}

export interface VagueTerm {
  term: string;
  span: Span;
  why: string;
}

export interface Question {
  id: string;
  itemId: string;
  fieldId: string;
  text: string;
  /** Higher = answer changes cost, scope or start date more. */
  score: number;
  /** What the answer affects, for display. */
  affects: string[];
}

export interface ChangeLogEntry {
  at: string;
  itemId: string;
  label: string;
  from: string;
  to: string;
  quote?: string;
}

export interface Brief {
  original: string;
  projectType: ProjectType;
  projectTypeLabel: string;
  items: BriefItem[];
  vagueTerms: VagueTerm[];
  questions: Question[];
  /** "ai" = full pipeline, "rules" = reduced mode without the language model. */
  mode: "ai" | "rules";
  modeNote?: string;
  replies: { text: string; at: string }[];
  changelog: ChangeLogEntry[];
  stats: { verified: number; downgraded: number; dropped: number };
  createdAt: string;
}

// ---------- Request schemas (API input validation) ----------

export const AnalyzeRequestSchema = z.object({
  text: z.string().trim().min(10, "Please paste a longer request (at least 10 characters).").max(8000, "Request is too long (max 8,000 characters)."),
  projectType: z.enum([...PROJECT_TYPES, "auto"]).optional().default("auto"),
});

export const MergeRequestSchema = z.object({
  reply: z.string().trim().min(2, "Please paste the client's reply.").max(8000, "Reply is too long (max 8,000 characters)."),
  brief: z.custom<Brief>((v) => typeof v === "object" && v !== null && Array.isArray((v as Brief).items), "Invalid brief"),
});

// ---------- Model output schemas (validate what the LLM returns) ----------

export const ModelItemSchema = z.object({
  fieldId: z.string(),
  label: z.string(),
  value: z.string(),
  status: z.enum(["confirmed", "unclear"]),
  quote: z.string(),
  reason: z.string().optional().default(""),
});

export const ModelExtractionSchema = z.object({
  projectType: z.enum(PROJECT_TYPES),
  items: z.array(ModelItemSchema),
  questions: z
    .array(z.object({ fieldId: z.string(), question: z.string() }))
    .optional()
    .default([]),
});
export type ModelExtraction = z.infer<typeof ModelExtractionSchema>;

export const ModelMergeSchema = z.object({
  answers: z.array(
    z.object({
      fieldId: z.string(),
      value: z.string(),
      quote: z.string(),
      status: z.enum(["confirmed", "unclear"]),
    }),
  ),
});
export type ModelMerge = z.infer<typeof ModelMergeSchema>;
