import React, { useState } from "react";
import { Check, Circle, CircleDot, SkipForward } from "lucide-react";
import { getProgram, restFor } from "../data/program.js";
import { variantsOf } from "../data/exerciseInfo.js";
import * as S from "../lib/session.js";
import { setsOf } from "../lib/stats.js";
import { longDate, restText, setText } from "../lib/format.js";
import { photo, Sheet, Thumb } from "./ui.jsx";

function PastSets({ ex, history, unit, limit }) {
  const past = setsOf(history, ex.id).slice(0, limit);
  if (!past.length) return <p className="small">Nothing logged yet for this one.</p>;
  return past.map(({ session, sets }) => (
    <div key={session.id || session.date} className="line">
      <span className="meta">{longDate(session.date)}</span>
      <span style={{ textAlign: "right" }}>
        {sets.map((s, i) => (
          <span key={i} style={{ display: "block", fontVariantNumeric: "tabular-nums" }}>
            Set {s.set}: {setText(s, ex, unit)}
          </span>
        ))}
      </span>
    </div>
  ));
}

export function HistorySheet({ ex, history, unit, onClose }) {
  return (
    <Sheet title={ex.name} label={`${ex.name} history`} onClose={onClose}>
      <PastSets ex={ex} history={history} unit={unit} limit={20} />
    </Sheet>
  );
}

// `planEx` is the program's exercise, `ex` the variation in use.
export function ExerciseSheet({ planEx, ex, plan, history, unit, images, onSwap, onClose }) {
  const others = variantsOf(planEx).filter((v) => v.id !== ex.id);
  return (
    <Sheet title={ex.name} onClose={onClose}>
      {images && ex.img && (
        <>
          <div className="pair" style={ex.frames === 1 ? { gridTemplateColumns: "1fr" } : undefined}>
            {Array.from({ length: ex.frames || 2 }, (_, i) => (
              <img key={i} src={photo(`${ex.img}-${i + 1}`)} alt={`${ex.name}, position ${i + 1}`} style={{ objectPosition: ex.pos }} />
            ))}
          </div>
        </>
      )}
      <ol style={{ margin: "14px 0", paddingLeft: 22, listStyle: "decimal" }}>
        {(ex.how || []).map((h) => (
          <li key={h} style={{ marginBottom: 6 }}>
            {h}
          </li>
        ))}
      </ol>
      <div className="facts rule" style={{ paddingTop: 12 }}>
        <span className="meta">Works</span>
        <span>{ex.muscles}</span>
        <span className="meta">Uses</span>
        <span>{ex.equip}</span>
        <span className="meta">Plan</span>
        <span>
          {planEx.sets} sets of {ex.reps}
          {restText(restFor(planEx, plan)) && `. ${restText(restFor(planEx, plan))}`}
        </span>
        <span className="meta">Notes</span>
        <span>
          {planEx.note}
          {planEx.filler && `. Do these ${planEx.filler}`}
        </span>
        {planEx.swap && (
          <>
            <span className="meta">If it hurts</span>
            <span>{planEx.swap}</span>
          </>
        )}
      </div>
      {others.length > 0 && (
        <>
          <h3 className="h h-item" style={{ margin: "20px 0 8px" }}>
            Swap choices
          </h3>
          {onSwap ? (
            <button className="btn2 wide" onClick={onSwap}>
              Swap this exercise
            </button>
          ) : (
            <p className="small">{others.map((o) => (o.why ? `${o.name} (${o.why.toLowerCase()})` : o.name)).join(", ")}. You can swap once the workout is open.</p>
          )}
        </>
      )}
      <h3 className="h h-item" style={{ margin: "20px 0 8px" }}>
        Recent
      </h3>
      <PastSets ex={ex} history={history} unit={unit} limit={4} />
    </Sheet>
  );
}

export function SwapSheet({ planEx, current, history, unit, images, onPick, onClose }) {
  return (
    <Sheet title="Swap exercise" onClose={onClose}>
      {variantsOf(planEx).map((v) => {
        const last = setsOf(history, v.id)[0];
        return (
          <button key={v.id} className="pick" aria-pressed={v.id === current} onClick={() => onPick(v.id)}>
            <Thumb ex={v} show={images} />
            <span>
              <span className="h h-item" style={{ display: "block" }}>
                {v.name}
              </span>
              <span className="small" style={{ display: "block" }}>
                {[v.isDefault ? "In your plan" : v.why, last && `last ${setText(last.sets[0], v, unit)}`].filter(Boolean).join(" · ") || v.equip}
              </span>
            </span>
            {v.id === current && <Check size={22} aria-label="current" />}
          </button>
        );
      })}
      <p className="small" style={{ marginTop: 12 }}>
        Sets you already logged stay with the exercise you did them on.
      </p>
    </Sheet>
  );
}

const ICON = {
  completed: <Check size={22} className="good" aria-hidden="true" />,
  current: <CircleDot size={22} aria-hidden="true" />,
  skipped: <SkipForward size={22} aria-hidden="true" />,
  pending: <Circle size={22} style={{ color: "var(--field)" }} aria-hidden="true" />,
};

export function OverviewSheet({ session, onGo, onStep, onSkip, onExit, onFinish, onDiscard, onClose }) {
  const program = getProgram(session.programId);
  const warm = session.warmup.filter(Boolean).length;
  const rec = session.recovery.filter(Boolean).length;
  const c = S.counts(session);
  return (
    <Sheet title={program.days[session.dayId].title} label="Workout overview" onClose={onClose}>
      <p className="meta">
        {c.done} of {c.planned} sets{c.skipped > 0 && ` · ${c.skipped} skipped`}
      </p>
      {session.warmup.length > 0 && (
        <button className="line" onClick={() => onStep("warmup")} style={{ borderTop: 0 }}>
          <span className="h h-item">Warm-up</span>
          <span className="meta">
            {warm}/{session.warmup.length}
          </span>
        </button>
      )}
      {S.planFor(session).map((ex) => {
        const st = S.statusOf(session, ex);
        const name = S.currentExercise(session, ex.id).name;
        return (
          <div key={ex.id} className="row rule">
            <button className="step" onClick={() => onGo(ex.id)}>
              {ICON[st.state]}
              <span>
                <span className="h h-item" style={{ display: "block" }}>
                  {name}
                </span>
                <span className="meta">
                  {st.done}/{st.planned} sets · {st.state}
                </span>
              </span>
            </button>
            {st.state !== "completed" && (
              <button className="btn2" onClick={() => onSkip(ex.id, st.state !== "skipped")} aria-label={`${st.state === "skipped" ? "Resume" : "Skip"} ${name}`}>
                {st.state === "skipped" ? "Resume" : "Skip"}
              </button>
            )}
          </div>
        );
      })}
      {session.recovery.length > 0 && (
        <button className="line" onClick={() => onStep("recovery")}>
          <span className="h h-item">Recovery</span>
          <span className="meta">
            {rec}/{session.recovery.length}
          </span>
        </button>
      )}
      <div style={{ display: "grid", gap: 8, marginTop: 16 }}>
        <button className="btn2 wide" onClick={onExit}>
          Leave and resume later
        </button>
        {c.done > 0 && (
          <button className="btn2 wide dark" onClick={onFinish}>
            {S.firstOpen(session) ? "Finish early" : "Finish workout"}
          </button>
        )}
        <button className="btn2 wide danger" onClick={onDiscard}>
          Discard workout
        </button>
      </div>
    </Sheet>
  );
}

export function NotesField({ value, onSave }) {
  const [text, setText] = useState(value || "");
  return (
    <label style={{ display: "block", marginTop: 20 }}>
      <span className="h h-item">Notes</span>
      <textarea
        className="field text"
        rows={3}
        value={text}
        placeholder="Knee, back, sleep, how it felt"
        style={{ marginTop: 6 }}
        onChange={(e) => {
          setText(e.target.value);
          onSave(e.target.value);
        }}
      />
    </label>
  );
}
