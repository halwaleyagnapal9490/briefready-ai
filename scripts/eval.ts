/**
 * Golden-set evaluation. Run: npm run eval
 * Reports, over hand-labelled requests:
 *  - Invented-fact rate: Confirmed items for fields the label says were NOT stated,
 *    or whose quote is not found verbatim in the request. Target: 0.
 *  - Missing-decision recall: share of labelled not-stated fields reported as Missing.
 *  - Vague recall: share of labelled vague fields reported as Unclear (or Missing).
 *  - Latency per request.
 * With GEMINI_API_KEY set it evaluates the full AI pipeline; without, rules-only mode.
 */
import golden from "../eval/golden.json";
import { analyze } from "../lib/pipeline";
import type { ProjectType } from "../lib/types";

interface Case { id: string; text: string; type: ProjectType; stated: string[]; vague: string[]; notStated: string[] }

(async () => {
  let invented = 0, confirmedTotal = 0, missHit = 0, missTotal = 0, vagueHit = 0, vagueTotal = 0, totalMs = 0;
  let mode = "";
  for (const c of golden as Case[]) {
    const t0 = Date.now();
    const b = await analyze(c.text, c.type);
    const ms = Date.now() - t0;
    totalMs += ms;
    mode = b.mode;
    const status = (f: string) => {
      const its = b.items.filter((i) => i.fieldId === f);
      if (its.some((i) => i.status === "confirmed")) return "confirmed";
      if (its.some((i) => i.status === "unclear")) return "unclear";
      return "missing";
    };
    const conf = b.items.filter((i) => i.status === "confirmed");
    confirmedTotal += conf.length;
    const bad = conf.filter((i) => c.notStated.includes(i.fieldId) || !i.quote || !c.text.includes(i.quote));
    invented += bad.length;
    for (const f of c.notStated) { missTotal++; if (status(f) === "missing") missHit++; }
    for (const f of c.vague) { vagueTotal++; if (status(f) !== "confirmed") vagueHit++; }
    console.log(`${c.id.padEnd(10)} ${ms.toString().padStart(5)} ms  confirmed=${conf.length} invented=${bad.length}${bad.length ? " → " + bad.map((i) => i.fieldId).join(",") : ""}`);
  }
  const pct = (a: number, b: number) => (b ? ((100 * a) / b).toFixed(0) + "%" : "n/a");
  console.log("\nMode:", mode === "ai" ? "AI + verification" : "rules-only");
  console.log(`Invented-fact rate:      ${pct(invented, confirmedTotal)} (${invented}/${confirmedTotal} confirmed items)   target 0%`);
  console.log(`Missing-decision recall: ${pct(missHit, missTotal)} (${missHit}/${missTotal})   target ≥ 80%`);
  console.log(`Vague-wording recall:    ${pct(vagueHit, vagueTotal)} (${vagueHit}/${vagueTotal})`);
  console.log(`Average latency:         ${Math.round(totalMs / (golden as Case[]).length)} ms   target < 20,000 ms`);
})();
