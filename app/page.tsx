"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Brief, BriefItem, ProjectType, Status } from "@/lib/types";
import { SAMPLES } from "@/lib/samples";
import { CHECKLISTS } from "@/lib/checklists";
import { rankQuestions } from "@/lib/questions";
import { briefToMarkdown, deliverablesChecklist, questionsToMessage } from "@/lib/export";
import { uid } from "@/lib/text";
import HighlightedText from "@/components/HighlightedText";
import ItemCard from "@/components/ItemCard";

const STORAGE_KEY = "briefready.session.v1";
const STAGES = ["Cleaning text and hiding contact details", "Checking for vague wording", "Extracting requirements", "Verifying every quote against the request", "Finding missing decisions", "Writing and ranking client questions"];

function load<T>(key: string): T | null {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : null; } catch { return null; }
}
function save(key: string, v: unknown) {
  try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage unavailable */ }
}

export default function Home() {
  const [brief, setBrief] = useState<Brief | null>(null);
  const [text, setText] = useState("");
  const [sampleReply, setSampleReply] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const s = load<{ brief: Brief | null; text: string; sampleReply: string }>(STORAGE_KEY);
    if (s) { setBrief(s.brief); setText(s.text ?? ""); setSampleReply(s.sampleReply ?? ""); }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) save(STORAGE_KEY, { brief, text, sampleReply }); }, [brief, text, sampleReply, ready]);

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="logo">Brief<span>Ready</span></div>
          <div className="tag">Vague request in. Honest brief out.</div>
          <div className="spacer" />
          {brief && <button className="btn small" onClick={() => setBrief(null)}>+ New request</button>}
        </div>
      </header>
      <main className="wrap">
        {!ready ? null : brief ? (
          <Review brief={brief} setBrief={setBrief} sampleReply={sampleReply} />
        ) : (
          <InputScreen text={text} setText={setText} onDone={(b, reply) => { setBrief(b); setSampleReply(reply); }} />
        )}
      </main>
      <footer className="footer">
        BriefReady · Request text is analysed in memory and never stored on our server. Your session is saved only in this browser.{" "}
        <button className="btn ghost small" onClick={() => { save(STORAGE_KEY, null); location.reload(); }}>Clear my data</button>
      </footer>
    </>
  );
}

// ---------------------------------------------------------------------------

function InputScreen({ text, setText, onDone }: { text: string; setText: (t: string) => void; onDone: (b: Brief, sampleReply: string) => void }) {
  const [type, setType] = useState<ProjectType | "auto">("auto");
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");

  useEffect(() => {
    if (!loading) return;
    setStage(0);
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 900);
    return () => clearInterval(t);
  }, [loading]);

  const run = async () => {
    setError("");
    if (text.trim().length < 10) { setError("Please paste a client request (at least a sentence)."); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, projectType: type }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed");
      onDone(data as Brief, reply);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="hero">
      <h1>Turn a vague client request into a clear brief.</h1>
      <p className="lead">Paste the message exactly as the client sent it. BriefReady shows what is <b>confirmed</b>, what is <b>unclear</b> and what is <b>missing</b>, quoting the client&apos;s own words, and drafts the questions to send back. It never fills gaps with guesses.</p>
      <div className="panel">
        <label htmlFor="req" className="sr">Client request</label>
        <textarea id="req" className="big" placeholder={"e.g. “Hi, we need a modern website quickly for our bakery so customers can order cakes. Budget around 25k.”"} value={text} onChange={(e) => setText(e.target.value)} maxLength={8000} />
        <div className="row samples">
          <span className="lbl">Try an example:</span>
          {SAMPLES.map((s) => (
            <button key={s.id} className="chip" onClick={() => { setText(s.text); setReply(s.reply); setError(""); }}>{s.title}</button>
          ))}
        </div>
        <div className="row between">
          <div className="row">
            <label htmlFor="type" className="hint">Project type</label>
            <select id="type" value={type} onChange={(e) => setType(e.target.value as ProjectType | "auto")}>
              <option value="auto">Detect automatically</option>
              {Object.entries(CHECKLISTS).map(([id, c]) => <option key={id} value={id}>{c.label}</option>)}
            </select>
            <span className="hint">{text.length.toLocaleString()} / 8,000</span>
          </div>
          <button className="btn primary" onClick={run} disabled={loading}>{loading ? "Analysing…" : "Analyse request →"}</button>
        </div>
        {loading && (
          <div className="progress" aria-live="polite">
            {STAGES.map((s, i) => <div key={s} className={`st ${i < stage ? "done" : i === stage ? "active" : ""}`}><span className="dot" />{s}</div>)}
          </div>
        )}
        {error && <div className="error" role="alert">{error}</div>}
      </div>
      <div className="how">
        <div className="step"><b>1 · Evidence for everything</b>Every confirmed point quotes the client&apos;s exact words. Click it to see where it came from.</div>
        <div className="step"><b>2 · No guessing</b>Anything the client didn&apos;t decide is marked <i>To be confirmed</i>, never invented.</div>
        <div className="step"><b>3 · Ready-to-send questions</b>The questions that most affect cost, scope and deadline come first.</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function Review({ brief, setBrief, sampleReply }: { brief: Brief; setBrief: (b: Brief | null) => void; sampleReply: string }) {
  const [activeIds, setActiveIds] = useState<Set<string>>(new Set());
  const [hoverIds, setHoverIds] = useState<string[]>([]);
  const [tone, setTone] = useState<"friendly" | "formal">("friendly");
  const [toast, setToast] = useState("");
  const [reply, setReply] = useState(sampleReply);
  const [merging, setMerging] = useState(false);
  const [mergeError, setMergeError] = useState("");
  const origRef = useRef<HTMLDivElement>(null);

  const highlighted = useMemo(() => new Set([...activeIds, ...hoverIds]), [activeIds, hoverIds]);
  const counts = useMemo(() => ({
    confirmed: brief.items.filter((i) => i.status === "confirmed").length,
    unclear: brief.items.filter((i) => i.status === "unclear").length,
    missing: brief.items.filter((i) => i.status === "missing").length,
  }), [brief.items]);
  const top = brief.questions.slice(0, 5);
  const later = brief.questions.slice(5);
  const deliverables = deliverablesChecklist(brief);

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(""), 1800); };
  const copy = async (t: string, m: string) => { try { await navigator.clipboard.writeText(t); flash(m); } catch { flash("Copy failed. Select the text manually."); } };

  const update = (items: BriefItem[]) => {
    const next = { ...brief, items };
    next.questions = rankQuestions(next);
    setBrief(next);
  };

  const selectItem = (it: BriefItem) => {
    setActiveIds(new Set([it.id]));
    if (it.span) {
      requestAnimationFrame(() => {
        const el = document.querySelector(`[data-ids~="${it.id}"]`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
  };
  const selectFromText = (ids: string[]) => {
    setActiveIds(new Set(ids));
    document.getElementById(`item-${ids[0]}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const addItem = () => {
    const it: BriefItem = { id: uid(), fieldId: "other", label: "Note", value: "To be confirmed", status: "missing", source: "user", edited: true };
    update([...brief.items, it]);
    setActiveIds(new Set([it.id]));
  };

  const merge = async () => {
    setMergeError("");
    if (reply.trim().length < 2) { setMergeError("Paste the client's reply first."); return; }
    setMerging(true);
    try {
      const res = await fetch("/api/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ brief, reply }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      const updated = (data as Brief).changelog.length - brief.changelog.length;
      setBrief(data as Brief);
      setReply("");
      flash(updated > 0 ? `${updated} item${updated > 1 ? "s" : ""} updated from the reply` : "No open items were answered in that reply");
    } catch (e) {
      setMergeError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setMerging(false);
    }
  };

  const groups: { status: Status; title: string }[] = [
    { status: "confirmed", title: "Confirmed: the client said this" },
    { status: "unclear", title: "Unclear: needs the client to clarify" },
    { status: "missing", title: "Missing: not mentioned, to be confirmed" },
  ];

  return (
    <>
      <div className="summary">
        <h2>Draft brief</h2>
        <span className="pill neutral">{brief.projectTypeLabel}</span>
        <span className="pill confirmed">✓ {counts.confirmed} confirmed</span>
        <span className="pill unclear">? {counts.unclear} unclear</span>
        <span className="pill missing">! {counts.missing} missing</span>
        <span className={`pill ${brief.mode === "ai" ? "neutral" : "warn"}`}>{brief.mode === "ai" ? "AI + verification" : "Rules-only mode"}</span>
        {brief.stats.dropped > 0 && <span className="hint">{brief.stats.dropped} unsupported AI suggestion{brief.stats.dropped > 1 ? "s" : ""} rejected by the verifier</span>}
      </div>
      {brief.modeNote && <div className="notice">{brief.modeNote} Results are still verified, but may catch fewer details.</div>}

      <div className="cols">
        {/* ---- Original ---- */}
        <section className="col sticky" ref={origRef} aria-label="Original request">
          <h3>Original request</h3>
          <HighlightedText text={brief.original} items={brief.items.filter((i) => i.source === "request")} vague={brief.vagueTerms} activeIds={highlighted} onHover={setHoverIds} onSelect={selectFromText} />
          <div className="legend">
            <span><i className="sw" style={{ background: "var(--ok-bg)", borderBottom: "2px solid var(--ok)" }} />confirmed</span>
            <span><i className="sw" style={{ background: "var(--un-bg)", borderBottom: "2px solid var(--un)" }} />unclear</span>
            <span><i className="sw" style={{ borderBottom: "2px dotted var(--un)" }} />vague word</span>
          </div>

          {brief.replies.map((r, idx) => (
            <div key={r.at}>
              <div className="divider" />
              <h3>Client reply {brief.replies.length > 1 ? idx + 1 : ""}</h3>
              <HighlightedText text={r.text} items={brief.items.filter((i) => i.source === "reply" && i.replyIndex === idx)} activeIds={highlighted} onHover={setHoverIds} onSelect={selectFromText} />
            </div>
          ))}

          <div className="divider" />
          <div className="reply-box">
            <h3>Got an answer from the client?</h3>
            <span className="hint">Paste their reply. Open items will be updated, quoting the reply as evidence.</span>
            <textarea aria-label="Client reply" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Paste the client's reply here…" maxLength={8000} />
            <div className="row">
              <button className="btn primary small" onClick={merge} disabled={merging}>{merging ? "Updating…" : "Update brief from reply"}</button>
            </div>
            {mergeError && <div className="error" role="alert">{mergeError}</div>}
          </div>
        </section>

        {/* ---- Brief ---- */}
        <section className="col" aria-label="Draft brief">
          <h3>
            <span>Brief &amp; checklist</span>
            <span className="row">
              <button className="btn small" onClick={() => copy(briefToMarkdown(brief), "Brief copied")}>Copy brief</button>
              <button className="btn small" onClick={() => { const blob = new Blob([briefToMarkdown(brief)], { type: "text/markdown" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "project-brief.md"; a.click(); }}>Download .md</button>
            </span>
          </h3>
          {groups.map((g) => {
            const items = brief.items.filter((i) => i.status === g.status);
            if (!items.length) return null;
            return (
              <div key={g.status}>
                <div className="section-title"><span className={`pill ${g.status}`}>{items.length}</span>{g.title}</div>
                {items.map((it) => (
                  <ItemCard
                    key={it.id + it.status + it.value}
                    item={it}
                    active={highlighted.has(it.id)}
                    onSelect={() => selectItem(it)}
                    onChange={(patch) => update(brief.items.map((x) => (x.id === it.id ? { ...x, ...patch } : x)))}
                    onDelete={() => update(brief.items.filter((x) => x.id !== it.id))}
                  />
                ))}
              </div>
            );
          })}
          <button className="btn small" onClick={addItem} style={{ marginTop: 6 }}>+ Add item</button>

          <div className="divider" />
          <div className="section-title">Deliverables checklist <span className="hint">(confirmed items only)</span></div>
          {deliverables.length ? (
            <ul className="deliv">{deliverables.map((d) => <li key={d}><label><input type="checkbox" /> {d}</label></li>)}</ul>
          ) : <p className="hint">Nothing confirmed yet. Answers from the client will appear here.</p>}

          {brief.changelog.length > 0 && (
            <details open>
              <summary>Change log ({brief.changelog.length})</summary>
              <ul className="changelog">
                {brief.changelog.map((c, n) => <li key={n}><b>{c.label}</b>: {c.from} → <b>{c.to}</b>{c.quote && <> · <i>“{c.quote}”</i></>}</li>)}
              </ul>
            </details>
          )}
        </section>

        {/* ---- Questions ---- */}
        <section className="col sticky questions" aria-label="Questions for the client">
          <h3>
            <span>Questions for the client</span>
            <span className="toggle" role="group" aria-label="Message tone">
              <button aria-pressed={tone === "friendly"} onClick={() => setTone("friendly")}>Friendly</button>
              <button aria-pressed={tone === "formal"} onClick={() => setTone("formal")}>Formal</button>
            </span>
          </h3>
          {top.length ? (
            <>
              <p className="hint" style={{ marginTop: 0 }}>Ranked by how much the answer changes cost, scope or deadline.</p>
              <ol>
                {top.map((q) => (
                  <li key={q.id} onMouseEnter={() => setHoverIds([q.itemId])} onMouseLeave={() => setHoverIds([])}>
                    {q.text}
                    <span className="affects">{q.affects.map((a) => <span key={a}>{a}</span>)}</span>
                  </li>
                ))}
              </ol>
              <div className="row">
                <button className="btn primary small" onClick={() => copy(questionsToMessage(top, tone), "Message copied. Paste it into WhatsApp or email")}>Copy as message</button>
                {later.length > 0 && <button className="btn small" onClick={() => copy(questionsToMessage(brief.questions, tone), "All questions copied")}>Copy all {brief.questions.length}</button>}
              </div>
              {later.length > 0 && (
                <details>
                  <summary>{later.length} lower-priority question{later.length > 1 ? "s" : ""} for later</summary>
                  <ol start={6}>{later.map((q) => <li key={q.id}>{q.text}</li>)}</ol>
                </details>
              )}
            </>
          ) : <p>Everything in the checklist is confirmed. Nothing left to ask. 🎉</p>}
        </section>
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
