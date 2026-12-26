import React, { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { sessionsFor } from "../data/program.js";

function shortDate(iso) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// "24 sessions · Oct 14 – Dec 23" (history is newest-first)
function summary(history, programId) {
  const s = sessionsFor(history, programId);
  if (!s.length) return "Not started";
  const first = shortDate(s[s.length - 1].date);
  const last = shortDate(s[0].date);
  return `${s.length} session${s.length === 1 ? "" : "s"} · ${first === last ? first : `${first} – ${last}`}`;
}

export default function ProgramPicker({ programs, current, history, colors, onSelect }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3" style={{ border: `1px solid ${colors.ink}` }}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between px-3 py-2 text-left"
        style={{ color: colors.ink }}
      >
        <span>
          <span className="text-[11px] tracking-widest block" style={{ color: colors.inkFaint }}>
            PROGRAM
          </span>
          <span className="stencil text-2xl leading-none">{current.name.toUpperCase()}</span>
        </span>
        <span className="flex items-center gap-1 text-sm" style={{ color: colors.olive }}>
          SWITCH <ChevronDown size={14} style={{ transform: open ? "rotate(180deg)" : "none" }} />
        </span>
      </button>
      {open &&
        programs.map((p) => {
          const active = p.id === current.id;
          return (
            <button
              key={p.id}
              onClick={() => {
                onSelect(p.id);
                setOpen(false);
              }}
              aria-pressed={active}
              className="w-full flex items-center justify-between px-3 py-3 text-left"
              style={{
                borderTop: `1px dashed ${colors.line}`,
                background: active ? colors.paperDark : "transparent",
                color: colors.ink,
              }}
            >
              <span>
                <span className="text-base font-semibold block">{p.name}</span>
                <span className="text-xs block" style={{ color: colors.inkFaint }}>
                  {p.tagline}
                </span>
                <span className="text-xs block" style={{ color: colors.olive }}>
                  {summary(history, p.id)}
                </span>
              </span>
              {active && <Check size={16} color={colors.olive} className="shrink-0" />}
            </button>
          );
        })}
    </div>
  );
}
