# BriefReady

**Turn a vague client request into a clear, honest project brief.**

Paste a project request exactly as a client sent it, for example *"We need a modern website quickly so customers can order cakes. Budget around ₹25k."* BriefReady returns:

1. **The original request, colour-highlighted**, so every point can be traced to the client's own words.
2. **An editable brief and deliverables checklist** in which every point is labelled **✓ Confirmed**, **? Unclear** or **! Missing**. Missing decisions read *To be confirmed* and are never guessed.
3. **A short, ranked list of questions** to copy and send to the client.

> **Core principle — evidence-locked briefs.** The AI model only *proposes* requirements. Our code decides what is Confirmed: an item is Confirmed only if its supporting quote is found in the request. Missing items come from project-type checklists, never from the model.

![Review screen](docs/review.png)

**Live demo:** `<add your Vercel URL here>` · Click any example on the home page to try it with no typing.

---

## How to use it (30 seconds)

1. Open the site and click **"Bakery website"** (or paste your own request) → **Analyse request**.
2. Click any brief item: its source phrase lights up in the original. Hover a highlighted phrase to see which items it supports.
3. Click **Edit** on any item to change its value or status. Your edits are marked *edited by you*.
4. Choose **Friendly** or **Formal** → **Copy as message**, and paste it into WhatsApp or email.
5. The sample client reply is pre-filled on the left. Click **Update brief from reply** and watch open items become Confirmed, each citing the reply, with a change log.
6. **Copy brief** or **Download .md** to save the result.

---

## Round 2 rubric → where to find the evidence

| Criterion | Evidence in this project |
|---|---|
| **Core workflow runs end to end** (30) | Paste → analyse → three-panel review → edit → copy questions → paste reply → updated brief → export. Works on desktop and mobile. Three one-click samples. If the AI is unavailable, a **rules-only mode** still produces a verified brief, so the workflow never breaks. |
| **Technical depth and reliability** (25) | Six-stage pipeline (below). Schema-validated AI output (Zod), a deterministic quote verifier with exact and fuzzy matching, a paraphrase check, checklist-based gap detection, timeout + retry + fallback, rate limiting, PII masking. **23 automated tests**, including one where a fake model invents a requirement and the verifier rejects it. |
| **Progress against the plan** (20) | Everything in the Round 1 plan's core feature list is built (see the table below), plus all three named improvements. |
| **The three improvements we named** (15) | ① Two-way trace highlighting ② Client-reply merge with change log ③ Questions ranked by blocking impact, with friendly/formal tone. All are working. |
| **Usability so far** (10) | No sign-up. One-click examples. Clear status labels with icons and text (not colour alone). Keyboard accessible. Copy-ready output. Session saved in the browser. |

### Round 1 plan vs. what is built

| Planned feature | Status |
|---|---|
| Paste one request, see the original alongside the review | ✅ |
| Extract deliverables, features, constraints, dates, responsibilities | ✅ |
| Confirmed / Unclear / Missing labels, citing the phrase | ✅ |
| Flag vague terms (modern, simple, ASAP…) | ✅ 90+ term lexicon + model judgement in context |
| Editable brief + deliverables checklist from confirmed details only | ✅ |
| Short, prioritised, copyable client questions | ✅ |
| ① Two-way trace highlighting | ✅ |
| ② Client-reply merge with change log | ✅ |
| ③ Blocking-impact question ranking + tone | ✅ |
| Rules-only fallback mode | ✅ |
| Golden-set evaluation | ✅ `npm run eval` |
| Rich-text notes editor (TipTap) | ⏭ Replaced by simple inline editing. Faster and enough for the core flow. |
| Tailwind CSS | ⏭ Replaced by one plain CSS file to keep dependencies minimal. |

---

## Architecture

```
Browser (Next.js client)                 Server route  /api/analyze   (and /api/merge)
┌──────────────────────────┐   request   ┌──────────────────────────────────────────────────────┐
│ Paste box + examples     │ ──────────► │ A  Clean + redact      mask emails/phones (same length)│ code
│ Three-pane review        │             │ B  Rule pre-pass       vague terms, dates, ₹, numbers │ code
│ ① trace highlighting     │             │ C  LLM extraction      Gemini, JSON schema, each item │ AI
│ Inline editing           │             │                        must carry an exact quote      │
│ ② paste client reply     │             │ D  Quote verifier      ONLY gate to "Confirmed"       │ code
│ ③ ranked questions       │ ◄────────── │ E  Gap checker         checklist → Missing            │ code
│ Copy / .md export        │  brief JSON │ F  Questions           AI wording + code ranking      │ AI+code
│ localStorage only        │             │ Fallback: if C fails → A+B+E rules-only, labelled     │
└──────────────────────────┘             └──────────────────────────────────────────────────────┘
```

| File | Responsibility |
|---|---|
| `lib/pipeline.ts` | Orchestrates the stages for `analyze()` and `mergeReply()` |
| `lib/gemini.ts` | Gemini REST client: structured JSON output, timeout, retry, automatic fallback across Gemini models when one is overloaded |
| `lib/verify.ts` | **The gate.** Quote verification, paraphrase check, vague-wording downgrade |
| `lib/text.ts` | Offset-preserving normalisation, exact + fuzzy quote matching |
| `lib/checklists.ts` | Decision checklists for 5 project types, with impact weights |
| `lib/rules.ts` | PII redaction and rules-only extraction (handles negation, e.g. "no online payment") |
| `lib/lexicon.ts` | Vague-term lexicon with the reason each term is vague |
| `lib/questions.ts` | Blocking-impact ranking |
| `app/page.tsx`, `components/*` | Three-panel UI, trace highlighting, editing, export |

### The hardest problem: stopping the AI from inventing requirements

Asked to extract requirements, a language model will happily turn *"order cakes"* into *"e-commerce with Razorpay"*. Prompting alone can't guarantee it won't. So:

1. **Quotes are mandatory.** The JSON schema requires an exact quote for every item.
2. **Code verifies them.** `findQuote()` looks for the quote in the request (exact after normalising case, quotes and spaces, otherwise a strict ≥ 90% token-overlap fuzzy match). If it isn't found, the item is **dropped**, and the UI shows how many AI suggestions were rejected.
3. **Paraphrase check.** A Confirmed value may not add numbers missing from its quote (quote "around ₹25k" → value "₹30,000" is downgraded to Unclear).
4. **Vague evidence can't confirm.** A deadline whose quote is just "quickly" is downgraded to Unclear.
5. **Missing is computed, not generated.** Any checklist decision without verified evidence becomes *To be confirmed*.
6. **Prompt-injection resistant.** The request is passed between markers as data. Whatever the text says, the model can't change the output schema or the verifier's decisions.

---

## Evaluation

`npm run eval` runs the pipeline over `eval/golden.json`: six hand-labelled requests covering a website, a mobile app, branding, social media and an edge case with explicit details.

Results in **rules-only mode** (no API key):

| Metric | Result | Target |
|---|---|---|
| Invented-fact rate (Confirmed items not stated by the client) | **0% (0/28)** | 0% |
| Missing-decision recall | **100% (30/30)** | ≥ 80% |
| Vague-wording recall | **100% (10/10)** | — |
| Average latency | **< 0.1 s** | < 20 s |

Run it again with `GEMINI_API_KEY` set to measure the AI pipeline. *Caveat: the set is small and was labelled by the team. We will grow it with real anonymised requests in Round 3.*

`npm test` runs 23 unit and integration tests (Vitest), covering quote matching, the verifier, rules-only mode, negation handling, PII masking, a hallucinating-model scenario and the model-failure fallback.

---

## Run locally

```bash
npm install
cp .env.example .env.local     # add your GEMINI_API_KEY (free at https://aistudio.google.com/apikey)
npm run dev                    # http://localhost:3000
npm test                       # unit + integration tests
npm run eval                   # golden-set metrics
```

Without an API key the app still works in rules-only mode.

## Deploy on Vercel

1. Push this folder to a **public** GitHub repository.
2. On vercel.com → **Add New → Project** → import the repo (framework: Next.js, no settings to change).
3. Under **Settings → Environment Variables** add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`). Redeploy.
4. Open the URL in an incognito window and test a sample.

---

## Privacy, security and human oversight

- Request text is processed in memory and **never stored or logged** on the server. Sessions live only in the user's browser, with one-click **Clear my data**.
- Emails and phone numbers are **masked before** text is sent to the AI provider.
- The API key is server-side only. Input length limits (8,000 chars) and per-IP rate limiting are in place.
- Everything is labelled a **draft**. Nothing is sent to the client automatically, and user edits are visibly marked.
- Status is shown with text and icons, not colour alone. All controls are keyboard-accessible.

## Known limitations

- Rules-only mode recognises common phrasings and may miss unusual wording. AI mode covers much more.
- The client-reply merge updates open fields only. New features mentioned in a reply are not yet added automatically.
- Requests are analysed in English. Hindi/Hinglish support is on the roadmap.

## Tech stack

Next.js 16 (React 19, TypeScript) · Google Gemini API (structured JSON output) · Zod · chrono-node · Vitest · Vercel

## AI usage disclosure

This project uses the **Google Gemini API** at runtime for requirement extraction and question wording. Development was **assisted by an AI coding assistant (Claude by Anthropic)**, which generated much of the initial code. The team reviewed, tested and adapted it. All AI output in the product passes through our deterministic verification layer.

## Team

| Member | Role | Responsibilities |
|---|---|---|
| H.YAGNAPAL (team lead) | Product & UX lead | Request corpus and sample requests, project-type checklists, screen design, question wording guidelines, submissions and the demo |
| G. LIKHITH SAI | Frontend engineer | Three-pane review UI, brief editor, two-way trace highlighting (①), copy/export, accessibility |
| K.PRASANNA KUMAR | AI & pipeline engineer | Extraction prompts and output format, quote verifier, paraphrase check, gap checker, client-reply merge (②), provider adapter and fallback mode |
| J.SACHIN | Quality, evaluation & DevOps | Golden-set labelling and evaluation script, question ranker (③), unit and integration tests, Vercel deployment, README and architecture docs |

