"use client";
import { useState } from "react";
import type { BriefItem, Status } from "@/lib/types";

const STATUS_TEXT: Record<Status, string> = { confirmed: "✓ Confirmed", unclear: "? Unclear", missing: "! Missing" };

interface Props {
  item: BriefItem;
  active: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<BriefItem>) => void;
  onDelete: () => void;
}

export default function ItemCard({ item, active, onSelect, onChange, onDelete }: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(item.value);
  const [status, setStatus] = useState<Status>(item.status);
  const tbc = item.status === "missing" || /^to be confirmed$/i.test(item.value);

  const save = () => {
    onChange({ value: value.trim() || "To be confirmed", status, edited: true, reason: status === item.status ? item.reason : "Changed by you." });
    setEditing(false);
  };

  return (
    <div
      id={`item-${item.id}`}
      className={`item ${active ? "active" : ""}`}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      aria-pressed={active}
      onKeyDown={(e) => { if (e.key === "Enter" && !editing) onSelect(); }}
    >
      <div className="head">
        <span className="label">{item.label}</span>
        <span className="badges">
          {item.source === "reply" && <span className="badge reply">from client reply</span>}
          {item.edited && <span className="badge">edited by you</span>}
          <span className={`pill ${item.status}`}>{STATUS_TEXT[item.status]}</span>
        </span>
      </div>
      {!editing ? (
        <>
          <div className={`value ${tbc ? "tbc" : ""}`}>{item.value}</div>
          {item.quote && <div className="quote">“{item.quote}”</div>}
          {item.reason && item.status !== "confirmed" && <div className="reason">{item.reason}</div>}
          {active && (
            <div className="row" style={{ marginTop: 6 }}>
              <button className="btn small" onClick={(e) => { e.stopPropagation(); setValue(item.value); setStatus(item.status); setEditing(true); }}>Edit</button>
              <button className="btn small ghost" onClick={(e) => { e.stopPropagation(); onDelete(); }}>Remove</button>
            </div>
          )}
        </>
      ) : (
        <div onClick={(e) => e.stopPropagation()}>
          <div className="edit-row">
            <input aria-label={`${item.label} value`} value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} autoFocus />
            <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
              <option value="confirmed">Confirmed</option>
              <option value="unclear">Unclear</option>
              <option value="missing">Missing</option>
            </select>
          </div>
          <div className="row" style={{ marginTop: 6 }}>
            <button className="btn small primary" onClick={save}>Save</button>
            <button className="btn small ghost" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
