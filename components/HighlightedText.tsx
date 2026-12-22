"use client";
import { useMemo } from "react";
import type { BriefItem, Status, VagueTerm } from "@/lib/types";

interface Props {
  text: string;
  items: BriefItem[];
  vague?: VagueTerm[];
  activeIds: Set<string>;
  onHover: (ids: string[]) => void;
  onSelect: (ids: string[]) => void;
}

// Unclear wins over Confirmed when spans overlap, so ambiguous wording is never hidden.
const RANK: Record<Status, number> = { unclear: 2, confirmed: 1, missing: 0 };

/**
 * Improvement ① — two-way trace highlighting.
 * Splits the text at every item/vague-term boundary so overlapping spans work,
 * then colours each segment by the strongest status of the items covering it.
 * Hovering or clicking a segment highlights the brief items it supports.
 */
export default function HighlightedText({ text, items, vague = [], activeIds, onHover, onSelect }: Props) {
  const segments = useMemo(() => {
    const withSpan = items.filter((i) => i.span);
    const cuts = new Set<number>([0, text.length]);
    for (const i of withSpan) { cuts.add(i.span!.start); cuts.add(i.span!.end); }
    for (const v of vague) { cuts.add(v.span.start); cuts.add(v.span.end); }
    const pts = [...cuts].filter((n) => n >= 0 && n <= text.length).sort((a, b) => a - b);
    const segs: { start: number; end: number; ids: string[]; status?: Status; vague?: VagueTerm }[] = [];
    for (let k = 0; k < pts.length - 1; k++) {
      const start = pts[k], end = pts[k + 1];
      if (start === end) continue;
      const covering = withSpan.filter((i) => i.span!.start <= start && i.span!.end >= end);
      const status = covering.sort((a, b) => RANK[b.status] - RANK[a.status])[0]?.status;
      const v = vague.find((x) => x.span.start <= start && x.span.end >= end);
      segs.push({ start, end, ids: covering.map((c) => c.id), status, vague: v });
    }
    return segs;
  }, [text, items, vague]);

  return (
    <div className="original">
      {segments.map((s) => {
        const chunk = text.slice(s.start, s.end);
        if (!s.ids.length && !s.vague) return <span key={s.start}>{chunk}</span>;
        const active = s.ids.some((id) => activeIds.has(id));
        const cls = ["seg", s.status ?? "", s.vague ? "vague" : "", active ? "active" : ""].join(" ");
        const title = [s.vague ? `Vague: ${s.vague.why}` : "", s.ids.length ? "Click to see the brief items this supports" : ""].filter(Boolean).join("\n");
        return (
          <span
            key={s.start}
            data-ids={s.ids.join(" ")}
            className={cls}
            title={title}
            role={s.ids.length ? "button" : undefined}
            tabIndex={s.ids.length ? 0 : undefined}
            onMouseEnter={() => s.ids.length && onHover(s.ids)}
            onMouseLeave={() => onHover([])}
            onClick={() => s.ids.length && onSelect(s.ids)}
            onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && s.ids.length) { e.preventDefault(); onSelect(s.ids); } }}
          >
            {chunk}
          </span>
        );
      })}
    </div>
  );
}
