import React, { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { parseWeight, weightText } from "../lib/format.js";

// A text field that shows a saved value but lets you type freely.
function Field({ value, onChange, error, id, ...props }) {
  const [text, setText] = useState(value);
  const ref = useRef(null);
  useEffect(() => {
    if (document.activeElement !== ref.current) setText(value);
  }, [value]);
  return (
    <input
      {...props}
      id={id}
      ref={ref}
      type="text"
      autoComplete="off"
      className={`field ${error ? "err" : ""}`}
      value={text}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? "set-error" : undefined}
      onFocus={(e) => {
        const el = e.target;
        setTimeout(() => el.select(), 0);
        setTimeout(() => el.scrollIntoView({ block: "center" }), 300);
      }}
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value);
      }}
      onBlur={() => setText(value)}
    />
  );
}

export default function SetTable({ ex, rows, active, values, errors, unit, onEdit, onUnmark, onPick, onLog, nameOf }) {
  const count = ex.timed ? "Seconds" : ex.carry ? "Steps" : "Reps";
  const load = ex.band ? "Band" : unit;
  const editable = (s) => rows.indexOf(s) === active || s.done;
  return (
    <form
      className={`sets ${ex.timed ? "one" : ""}`}
      aria-label={`${ex.name} sets`}
      onSubmit={(e) => {
        e.preventDefault();
        onLog();
      }}
    >
      <div className="set-head meta" aria-hidden="true">
        <span>Set</span>
        {!ex.timed && <span>{load}</span>}
        <span>{count}</span>
        <span />
      </div>
      {rows.map((s, i) => {
        const v = values[i];
        const err = errors && errors.set === i ? errors : null;
        const other = s.done && s.ex !== ex.id;
        const w = weightText(v.w, unit);
        const r = v.r == null ? "" : String(v.r);
        return (
          <div key={i}>
            <div className={`set-row ${i === active ? "active" : ""}`} aria-current={i === active ? "step" : undefined}>
              <b>{i + 1}</b>
              {!ex.timed &&
                (editable(s) ? (
                  <Field
                    value={w}
                    error={err && err.w}
                    inputMode={ex.band ? "text" : "decimal"}
                    aria-label={`Set ${i + 1} ${ex.band ? "band or weight" : `weight in ${unit}`}`}
                    placeholder={ex.band || ex.repsOnly ? "none" : ""}
                    onChange={(t) => onEdit(i, { w: parseWeight(t, unit) })}
                  />
                ) : (
                  <span className="dash" aria-hidden="true">
                    —
                  </span>
                ))}
              {editable(s) ? (
                <Field
                  value={r}
                  error={err && err.r}
                  inputMode="numeric"
                  aria-label={`Set ${i + 1} ${count.toLowerCase()}`}
                  onChange={(t) => onEdit(i, { r: /^\d+$/.test(t.trim()) ? Number(t) : t.trim() })}
                />
              ) : (
                <span className="dash" aria-hidden="true">
                  —
                </span>
              )}
              {s.done ? (
                <button type="button" className="icon" onClick={() => onUnmark(i)} aria-label={`Set ${i + 1} done. Tap to reopen it`}>
                  <span className="dot on">
                    <Check size={18} strokeWidth={3} />
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  className="icon"
                  onClick={() => (i === active ? onLog() : onPick(i))}
                  aria-label={i === active ? `Log set ${i + 1}` : `Go to set ${i + 1}`}
                >
                  <span className="dot" />
                </button>
              )}
            </div>
            {err && (
              <p id="set-error" role="alert" className="small bad" style={{ padding: "2px 0 6px 54px" }}>
                {[err.w, err.r].filter(Boolean).join(". ")}
              </p>
            )}
            {other && (
              <p className="small" style={{ paddingLeft: 54 }}>
                Done as {nameOf(s.ex)}
              </p>
            )}
          </div>
        );
      })}
      <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
    </form>
  );
}
