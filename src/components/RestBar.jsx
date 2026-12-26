import React, { useEffect, useRef, useState } from "react";
import { clock } from "../lib/format.js";

export function useNow(on, every = 250) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return undefined;
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, every);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [on, every]);
  return now;
}

// Rest tray. Counts to a saved finish time, so it's still right after the
// phone locks or the page reloads.
export default function RestBar({ rest, onAdd, onSkip, onZero }) {
  const now = useNow(Boolean(rest));
  const rung = useRef(null);
  const late = rest ? now - rest.endsAt : -1;

  useEffect(() => {
    if (!rest || late < 0 || rung.current === rest.endsAt) return;
    rung.current = rest.endsAt;
    if (late < 3000) onZero(); // not when coming back long after it ended
  }, [rest, late, onZero]);

  if (!rest) return null;
  const left = Math.max(0, Math.min(rest.total, Math.ceil((rest.endsAt - now) / 1000)));
  const ready = left === 0;
  const R = 24;
  const C = 2 * Math.PI * R;
  return (
    <div className="tray">
      <svg className="ring" viewBox="0 0 58 58" aria-hidden="true">
        <circle cx="29" cy="29" r={R} fill="none" stroke="#5d6350" strokeWidth="7" />
        <circle
          cx="29"
          cy="29"
          r={R}
          fill="none"
          stroke="#D4FF00"
          strokeWidth="7"
          strokeDasharray={C}
          strokeDashoffset={ready ? 0 : C * (1 - left / rest.total)}
          transform="rotate(-90 29 29)"
        />
      </svg>
      <div style={{ flex: 1, minWidth: 0 }}>
        {ready ? (
          <div className="h h-item">{rest.label === "REST" ? "Ready for next set" : "Time. Next one"}</div>
        ) : (
          <>
            <div className="meta" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{rest.label}</div>
            <div className="time" role="timer" aria-label={`${left} seconds left`}>
              {clock(left)}
            </div>
          </>
        )}
      </div>
      <span role="status" className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
        {ready ? "Timer done" : ""}
      </span>
      <button onClick={onAdd} aria-label="Add 15 seconds">
        +15s
      </button>
      <button onClick={onSkip}>{ready ? "OK" : "Skip"}</button>
    </div>
  );
}
