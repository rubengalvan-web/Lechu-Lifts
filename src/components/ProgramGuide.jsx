import React, { useState } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";

// Optional pieces a program can bring along (see src/data/program.js).
// Each renders nothing when the program doesn't define it.

export function WeekBanner({ week, colors }) {
  if (!week) return null;
  return (
    <div className="px-5 py-3" style={{ background: colors.paperDark, borderBottom: `1px solid ${colors.line}` }}>
      <div className="stencil text-xl leading-none" style={{ color: colors.oliveDark }}>
        {week.done ? week.phase : `WEEK ${week.number} OF ${week.total} · ${week.phase}`}
      </div>
      <div className="text-xs mt-1" style={{ color: colors.ink }}>
        {week.note}
      </div>
    </div>
  );
}

export function ProgramNotes({ notes, colors }) {
  const [open, setOpen] = useState(false);
  if (!notes) return null;
  return (
    <div style={{ borderBottom: `1px solid ${colors.line}` }}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center gap-1 px-5 py-3 text-xs tracking-wider text-left"
        style={{ color: colors.steel }}
      >
        {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />} PAIN RULE, RECOVERY + TIPS
      </button>
      {open && (
        <div className="px-5 pb-3 space-y-3">
          {notes.map((n) => (
            <div key={n.title} className="text-sm">
              <div className="font-semibold" style={{ color: colors.ink }}>
                {n.title}
              </div>
              <div style={{ color: colors.inkFaint }}>{n.text}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function WarmupList({ items, done, onToggle, colors }) {
  if (!items.length) return null;
  return (
    <div className="px-5 py-3" style={{ borderBottom: `1px solid ${colors.line}` }}>
      <div className="stencil text-xl leading-none mb-2" style={{ color: colors.ink }}>
        WARM-UP <span style={{ color: colors.inkFaint }}>· 8 MIN</span>
      </div>
      {items.map((item, i) => (
        <button
          key={item.name}
          onClick={() => onToggle(i)}
          aria-pressed={Boolean(done[i])}
          className="checkbox-btn w-full flex items-start gap-3 py-2 text-left"
          style={{ color: colors.ink }}
        >
          <span
            className="shrink-0 flex items-center justify-center"
            style={{
              width: 22,
              height: 22,
              border: `1.5px solid ${done[i] ? colors.olive : colors.line}`,
              background: done[i] ? colors.olive : "transparent",
            }}
          >
            {done[i] && <Check size={14} color={colors.paper} />}
          </span>
          <span>
            <span className="text-sm block">{item.name}</span>
            <span className="text-xs block" style={{ color: colors.inkFaint }}>
              {item.note}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
