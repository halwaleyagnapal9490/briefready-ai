/**
 * Words and phrases that sound like requirements but don't settle a decision.
 * Each entry explains *why* it is vague, which is shown to the user.
 */
export interface LexiconEntry {
  pattern: RegExp;
  why: string;
  /** Checklist field this vagueness usually belongs to. */
  fieldHint?: string;
}

const W = (words: string) => new RegExp(`\\b(?:${words})\\b`, "gi");

export const VAGUE_LEXICON: LexiconEntry[] = [
  // Time
  { pattern: W("asap|a\\.s\\.a\\.p|as soon as possible|urgently|urgent|quickly|quick|fast|soon|right away|immediately|in no time|shortly|at the earliest"), why: "Not a date. Ask for an exact deadline.", fieldHint: "deadline" },
  { pattern: W("this week|next week|this month|next month|by month end|end of the month"), why: "A rough period, not a date. Confirm the exact day.", fieldHint: "deadline" },
  // Look and feel
  { pattern: W("modern|sleek|clean|stylish|trendy|fresh|cool|attractive|beautiful|eye[- ]catching|aesthetic|elegant|classy|premium|luxurious|minimal|minimalist|professional[- ]looking|good[- ]looking"), why: "A matter of taste. Ask for 2–3 reference sites or examples they like.", fieldHint: "style" },
  // Complexity / quality
  { pattern: W("simple|basic|straightforward|standard|quick and dirty"), why: "Means different amounts of work to different people. Ask what exactly is included.", fieldHint: "scope" },
  { pattern: W("user[- ]friendly|intuitive|easy to use|seamless|smooth|engaging|interactive|dynamic"), why: "Describes a feeling, not a feature. Ask what users must be able to do.", fieldHint: "features" },
  { pattern: W("robust|scalable|secure|fast[- ]loading|high[- ]performance|world[- ]class|cutting[- ]edge|state[- ]of[- ]the[- ]art|best|top[- ]notch|high[- ]quality|perfect"), why: "No measurable target. Ask what level is actually needed.", fieldHint: "quality" },
  // Quantity
  { pattern: W("some|a few|few|several|many|lots of|a lot of|multiple|various|etc|and so on|and more|stuff|things"), why: "Open-ended quantity or list. Ask for the exact items.", fieldHint: "scope" },
  // Money
  { pattern: W("cheap|affordable|low[- ]cost|budget[- ]friendly|reasonable|reasonably priced|not too expensive|flexible budget"), why: "No figure. Ask for a budget range.", fieldHint: "budget" },
  // References to other products
  { pattern: /\b(?:like|similar to|same as|just like|inspired by)\s+(?:amazon|flipkart|swiggy|zomato|uber|instagram|facebook|airbnb|netflix|whatsapp|apple|google|youtube)\b/gi, why: "Big products have hundreds of features. Ask which specific parts they mean.", fieldHint: "features" },
  // Ownership
  { pattern: W("you decide|up to you|whatever you think|your call|as you see fit"), why: "The decision is handed over. Confirm in writing what you choose, before starting.", fieldHint: "scope" },
];

export function findVagueTerms(text: string): { term: string; start: number; end: number; why: string; fieldHint?: string }[] {
  const hits: { term: string; start: number; end: number; why: string; fieldHint?: string }[] = [];
  for (const e of VAGUE_LEXICON) {
    e.pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = e.pattern.exec(text))) {
      hits.push({ term: m[0], start: m.index, end: m.index + m[0].length, why: e.why, fieldHint: e.fieldHint });
    }
  }
  // drop overlaps, keep the longest
  hits.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  const out: typeof hits = [];
  for (const h of hits) {
    const last = out[out.length - 1];
    if (last && h.start < last.end) continue;
    out.push(h);
  }
  return out;
}

export function containsVague(text: string): boolean {
  return findVagueTerms(text).length > 0;
}
