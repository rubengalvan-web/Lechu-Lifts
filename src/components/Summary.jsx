import React from "react";
import { ChevronLeft, Trophy } from "lucide-react";
import { getProgram, sessionsFor } from "../data/program.js";
import { EXERCISE_INFO, variant } from "../data/exerciseInfo.js";
import { recordsFor, setsOf } from "../lib/stats.js";
import { bigNumber, dayName, longDate, setText, shortDate, toDisplay, volumeText, weightText } from "../lib/format.js";
import { NotesField } from "./Panels.jsx";
import { plainName } from "./ui.jsx";

// The variation as the plan describes it (timed? steps?), for showing old sets.
export function describe(entry, id, name) {
  const [slot] = id.split("~");
  const day = getProgram(entry.programId).days[entry.dayId];
  const ex = day && day.exercises.find((e) => e.id === slot);
  return ex && EXERCISE_INFO[slot] ? variant(ex, id) : { id, name };
}

export default function Summary({ entry, history, unit, fresh, nextUp, onNotes, onDone, onAgain }) {
  const program = getProgram(entry.programId);
  const records = recordsFor(entry, history);
  const before = sessionsFor(history, program.id).find((h) => h.dayId === entry.dayId && h.id !== entry.id && h.date < entry.date);
  const did = (entry.exercises || []).filter((e) => e.setsCompleted > 0);
  const diff = before ? toDisplay(entry.volume - before.volume, unit) : 0;

  return (
    <>
      <div className="scroll">
        <header className="row" style={{ paddingTop: 8, marginLeft: -12 }}>
          {!fresh && (
            <button className="icon" onClick={onDone} aria-label="Back">
              <ChevronLeft size={28} />
            </button>
          )}
          <span className="meta" style={{ marginLeft: fresh ? 12 : 0, minHeight: 48, display: "flex", alignItems: "center" }}>
            {longDate(entry.date)} • {program.name}
            {entry.week ? ` • Week ${entry.week}` : ""}
          </span>
        </header>
        <h1 className="h h-page">{fresh ? "Workout complete" : entry.dayTitle}</h1>
        <p className="meta" style={{ marginBottom: 14 }}>
          {dayName(entry.dayId)}
          {fresh && ` · ${entry.dayTitle}`}
        </p>

        <div className="stats">
          <div>
            <b>{entry.durationMin ? `${entry.durationMin} min` : "—"}</b>
            <span className="meta">{entry.recoveryTotal ? "Training time" : "Time"}</span>
          </div>
          <div>
            <b>
              {entry.setsCompleted}/{entry.totalSets}
            </b>
            <span className="meta">Sets</span>
          </div>
          <div>
            <b>{volumeText(entry.volume, unit)}</b>
            <span className="meta">Volume</span>
          </div>
          <div>
            {entry.recoveryTotal ? (
              <>
                <b>
                  {entry.recoveryDone}/{entry.recoveryTotal}
                </b>
                <span className="meta">Recovery steps</span>
              </>
            ) : (
              <>
                <b>{did.length || "—"}</b>
                <span className="meta">Exercises</span>
              </>
            )}
          </div>
        </div>

        {records.length > 0 && (
          <section style={{ marginTop: 20 }}>
            <h2 className="h h-sec" style={{ marginBottom: 8 }}>
              New records
            </h2>
            {records.map((r) => (
              <div key={r.id + r.kind} className="rec">
                <Trophy size={22} aria-hidden="true" />
                <span>
                  <strong style={{ fontWeight: 500 }}>{plainName(r.id, r.name)}</strong>
                  <span className="small" style={{ display: "block" }}>
                    {r.kind}: {r.volume ? volumeText(r.volume, unit) : `${weightText(r.w, unit)} ${unit} × ${r.r}`}
                  </span>
                </span>
              </div>
            ))}
          </section>
        )}

        {before && (
          <p className="cue" style={{ marginTop: 20 }}>
            Last {dayName(entry.dayId)} ({shortDate(before.date)}): {before.setsCompleted}/{before.totalSets} sets, {volumeText(before.volume, unit)}
            {before.durationMin ? `, ${before.durationMin} min` : ""}.{" "}
            {Math.round(diff) !== 0 && `This one was ${bigNumber(Math.abs(diff))} ${unit} ${diff > 0 ? "more" : "less"}.`}
          </p>
        )}

        {did.length > 0 && (
          <section style={{ marginTop: 20 }}>
            <h2 className="h h-sec" style={{ marginBottom: 8 }}>
              What you did
            </h2>
            {did.map((e) => {
              const ex = describe(entry, e.id, e.name);
              const sets = (setsOf([entry], e.id)[0] || { sets: [] }).sets;
              return (
                <div key={e.id} className="line">
                  <span className="h h-item">{ex.name}</span>
                  <span className="small" style={{ textAlign: "right", flex: "none", maxWidth: "50%" }}>
                    {sets.length ? sets.map((s) => <span key={s.set} style={{ display: "block" }}>{setText(s, ex, unit)}</span>) : `${e.setsCompleted} sets`}
                  </span>
                </div>
              );
            })}
          </section>
        )}

        {(entry.unfinished || []).length > 0 && (
          <section style={{ marginTop: 20 }}>
            <h2 className="h h-sec" style={{ marginBottom: 8 }}>
              Not finished
            </h2>
            {entry.unfinished.map((u) => (
              <div key={u.name} className="line">
                <span className="h h-item">{u.name}</span>
                <span className="meta">
                  {u.open} of {u.planned} sets {u.skipped ? "skipped" : "left"}
                </span>
              </div>
            ))}
          </section>
        )}

        <NotesField key={entry.id} value={entry.notes} onSave={onNotes} />
        {nextUp && (
          <p className="rule" style={{ marginTop: 20, paddingTop: 12 }}>
            <span className="meta">Next: </span>
            {nextUp}
          </p>
        )}
        {onAgain && (
          <button className="link" onClick={onAgain}>
            Do this day again
          </button>
        )}
      </div>
      <div className="dock last">
        <button className="btn" onClick={onDone}>
          {fresh ? "Done" : "Close"}
        </button>
      </div>
    </>
  );
}
