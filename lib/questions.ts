import { fieldById } from "./checklists";
import type { Brief, Question } from "./types";
import { uid } from "./text";

/**
 * Improvement ③ — rank questions by blocking impact.
 * score = field impact (1–5) × weight (missing 1.0, unclear 0.8) + bonus if
 * the field affects cost AND timeline. Questions about confirmed items are never asked.
 */
export function rankQuestions(brief: Brief, modelQuestions = new Map<string, string>()): Question[] {
  const qs: Question[] = [];
  const done = new Set<string>();
  for (const it of brief.items) {
    if (it.status === "confirmed") continue;
    const f = fieldById(brief.projectType, it.fieldId);
    if (!f) continue;
    const key = it.fieldId === "features" ? it.id : it.fieldId;
    if (done.has(key)) continue;
    done.add(key);
    const weight = it.status === "missing" ? 1 : 0.8;
    const bonus = f.affects.includes("cost") && f.affects.includes("timeline") ? 0.5 : 0;
    let text = modelQuestions.get(it.fieldId) || f.question;
    if (it.status === "unclear" && it.quote && !modelQuestions.get(it.fieldId)) {
      text = `You mentioned "${it.quote}". ${f.question}`;
    }
    qs.push({ id: uid("q"), itemId: it.id, fieldId: it.fieldId, text, score: Math.round((f.impact * weight + bonus) * 10) / 10, affects: f.affects });
  }
  return qs.sort((a, b) => b.score - a.score);
}

