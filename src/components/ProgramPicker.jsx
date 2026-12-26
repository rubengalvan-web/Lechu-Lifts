import React from "react";
import { Check } from "lucide-react";
import { sessionsFor } from "../data/program.js";
import { shortDate } from "../lib/format.js";

// "23 workouts · Sep 15 to Dec 21" (history is newest-first)
function logged(history, id) {
  const s = sessionsFor(history, id);
  if (!s.length) return "Not started";
  const first = shortDate(s[s.length - 1].date);
  const last = shortDate(s[0].date);
  return `${s.length} workout${s.length === 1 ? "" : "s"} · ${first === last ? first : `${first} to ${last}`}`;
}

export default function ProgramPicker({ programs, current, history, onSelect }) {
  return programs.map((p) => (
    <button key={p.id} className="pick" aria-pressed={p.id === current.id} onClick={() => onSelect(p.id)}>
      <span>
        <span className="h h-item" style={{ display: "block" }}>
          {p.name}
        </span>
        <span className="small" style={{ display: "block" }}>
          {p.tagline}
        </span>
        <span className="small good">{logged(history, p.id)}</span>
      </span>
      {p.id === current.id && <Check size={22} aria-label="current program" />}
    </button>
  ));
}
