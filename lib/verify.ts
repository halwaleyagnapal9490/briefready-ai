import { findQuote, numbersIn, normalize } from "./text";
import { findVagueTerms } from "./lexicon";
import type { BriefItem, Source, Span } from "./types";
import { uid } from "./text";

export interface ProposedItem {
  fieldId: string;
  label: string;
  value: string;
  status: "confirmed" | "unclear";
  quote: string;
  reason?: string;
}

export interface VerifyResult {
  items: BriefItem[];
  verified: number;
  downgraded: number;
  dropped: number;
}

/**
 * THE GATE. Language-model output only *proposes* items. This function decides
 * what may be shown as Confirmed:
 *  1. The quote must be found in the source text (exact, or strict fuzzy match).
 *     If not found, the item is dropped — we cannot show evidence for it.
 *  2. Paraphrase check: a Confirmed value may not add numbers that are not in
 *     its quote (e.g. quote "around 25k" -> value "₹30,000" is rejected).
 *  3. A Confirmed item whose quote rests on a vague word ("quickly", "modern")
 *     is downgraded to Unclear.
 */
export function verifyItems(source: string, proposed: ProposedItem[], origin: Source = "request"): VerifyResult {
  const items: BriefItem[] = [];
  let verified = 0;
  let downgraded = 0;
  let dropped = 0;

  for (const p of proposed) {
    const value = (p.value ?? "").trim();
    if (!p.quote || !value) {
      dropped++;
      continue;
    }
    const found = findQuote(source, p.quote);
    if (!found) {
      dropped++;
      continue;
    }
    const span: Span = { start: found.start, end: found.end };
    const exactQuote = source.slice(span.start, span.end);
    let status = p.status;
    let reason = p.reason?.trim() || undefined;

    if (status === "confirmed") {
      const extra = addedNumbers(value, exactQuote);
      if (extra.length) {
        status = "unclear";
        reason = `The value adds details (${extra.join(", ")}) that the client did not state.`;
      } else {
        const vague = findVagueTerms(exactQuote).filter((v) => isLoadBearing(v.term, exactQuote));
        if (vague.length && VAGUE_SENSITIVE.has(p.fieldId)) {
          status = "unclear";
          reason = `"${vague[0].term}": ${vague[0].why}`;
        }
      }
      if (status === "unclear") downgraded++;
      else verified++;
    }

    items.push({
      id: uid(),
      fieldId: p.fieldId || "other",
      label: p.label || "Detail",
      value: status === "unclear" && /^to be confirmed$/i.test(value) ? "To be confirmed" : value,
      status,
      quote: exactQuote,
      span,
      source: origin,
      reason,
    });
  }
  return { items, verified, downgraded, dropped };
}

/** Fields where a vague word in the evidence means the decision isn't made. */
const VAGUE_SENSITIVE = new Set(["deadline", "budget", "style", "pages", "quantity", "duration", "done"]);

/** A vague word is "load-bearing" if the quote is short enough that it carries the meaning. */
function isLoadBearing(term: string, quote: string): boolean {
  const words = normalize(quote).split(" ").length;
  return words <= 8 || normalize(quote).startsWith(normalize(term));
}

function addedNumbers(value: string, quote: string): string[] {
  const q = new Set(numbersIn(quote).map((n) => Math.round(n)));
  if (!q.size && !numbersIn(value).length) return [];
  return numbersIn(value)
    .map((n) => Math.round(n))
    .filter((n) => !q.has(n) && !isDateLike(n))
    .map(String);
}

// Dates are reformatted by the model ("5th March" -> "5 March 2027"); the year is allowed.
function isDateLike(n: number) {
  return n >= 2020 && n <= 2100;
}
