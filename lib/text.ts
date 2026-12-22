import type { Span } from "./types";

/**
 * Normalise a single character for matching: lower-case, unify quotes/dashes,
 * and treat all whitespace the same. Returns "" for characters we ignore.
 */
function normChar(ch: string): string {
  if (/\s/.test(ch)) return " ";
  const map: Record<string, string> = {
    "\u2018": "'", "\u2019": "'", "\u201A": "'", "\u201B": "'", "`": "'",
    "\u201C": '"', "\u201D": '"', "\u201E": '"',
    "\u2013": "-", "\u2014": "-", "\u2212": "-",
    "\u2026": "...",
  };
  return (map[ch] ?? ch).toLowerCase();
}

/**
 * Normalise text and keep a map from every normalised character back to its
 * index in the original. Runs of whitespace collapse to one space.
 */
export function normalizeWithMap(text: string): { norm: string; map: number[] } {
  let norm = "";
  const map: number[] = [];
  let lastSpace = true; // trims leading whitespace
  for (let i = 0; i < text.length; i++) {
    const n = normChar(text[i]);
    if (n === " ") {
      if (lastSpace) continue;
      lastSpace = true;
    } else {
      lastSpace = false;
    }
    for (const c of n) {
      norm += c;
      map.push(i);
    }
  }
  // trim trailing space
  if (norm.endsWith(" ")) {
    norm = norm.slice(0, -1);
    map.pop();
  }
  return { norm, map };
}

export function normalize(text: string): string {
  return normalizeWithMap(text).norm;
}

/** Strip surrounding quotes / punctuation a model often adds around a quote. */
export function cleanQuote(q: string): string {
  return q.trim().replace(/^["'\u201C\u201D\u2018\u2019\s.…]+|["'\u201C\u201D\u2018\u2019\s…]+$/g, "").trim();
}

interface Token {
  t: string;
  start: number; // index in original text
  end: number;
}

export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  const re = /[\p{L}\p{N}₹$€£%]+(?:[.'’][\p{L}\p{N}]+)*/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    out.push({ t: normalize(m[0]).replace(/[’']/g, "'"), start: m.index, end: m.index + m[0].length });
  }
  return out;
}

/**
 * Find where `quote` occurs in `source`.
 * 1. Exact match after normalisation (case, quotes, whitespace).
 * 2. Strict fuzzy match: a window of source tokens sharing >= `minOverlap`
 *    of the quote's tokens, in order-insensitive multiset terms, and of
 *    similar length. Tolerates tiny differences like a dropped comma or "&" vs "and".
 * Returns null if the quote cannot be found — the caller must not confirm it.
 */
export function findQuote(source: string, quote: string, minOverlap = 0.9): (Span & { method: "exact" | "fuzzy" }) | null {
  const q = cleanQuote(quote);
  if (q.length < 2) return null;

  const { norm, map } = normalizeWithMap(source);
  const nq = normalize(q);
  const idx = norm.indexOf(nq);
  if (idx >= 0) {
    return { start: map[idx], end: map[idx + nq.length - 1] + 1, method: "exact" };
  }

  const qTokens = tokenize(q.replace(/&/g, " and ")).map((t) => t.t);
  if (qTokens.length < 3) return null; // too short to fuzzy-match safely
  const sTokens = tokenize(source);
  let best: { score: number; start: number; end: number } | null = null;

  for (let len = Math.max(1, qTokens.length - 2); len <= qTokens.length + 2; len++) {
    for (let i = 0; i + len <= sTokens.length; i++) {
      const window = sTokens.slice(i, i + len);
      const bag = new Map<string, number>();
      for (const w of window) bag.set(w.t, (bag.get(w.t) ?? 0) + 1);
      let hit = 0;
      for (const t of qTokens) {
        const c = bag.get(t) ?? 0;
        if (c > 0) {
          hit++;
          bag.set(t, c - 1);
        }
      }
      // penalise windows much longer than the quote
      const score = hit / Math.max(qTokens.length, len);
      if (!best || score > best.score) best = { score, start: window[0].start, end: window[window.length - 1].end };
    }
  }
  if (best && best.score >= minOverlap) return { start: best.start, end: best.end, method: "fuzzy" };
  return null;
}

/** Numbers that appear in a string, normalised ("25k" -> 25000, "1,200" -> 1200). */
export function numbersIn(s: string): number[] {
  const out: number[] = [];
  const re = /(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|l|lakh|lakhs|lac|m|million|cr|crore)?\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    let n = parseFloat(m[1].replace(/,/g, ""));
    const unit = (m[2] ?? "").toLowerCase();
    if (unit === "k" || unit === "thousand") n *= 1_000;
    else if (unit === "l" || unit.startsWith("lakh") || unit === "lac") n *= 100_000;
    else if (unit === "m" || unit === "million") n *= 1_000_000;
    else if (unit === "cr" || unit === "crore") n *= 10_000_000;
    out.push(n);
  }
  const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20 };
  for (const [w, n] of Object.entries(words)) if (new RegExp(`\\b${w}\\b`, "i").test(s)) out.push(n);
  return out;
}

export function uid(prefix = "i"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}
