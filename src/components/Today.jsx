import React from "react";
import { Check, ChevronDown, ChevronRight, Dumbbell, Eye, Play } from "lucide-react";
import { exercisesFor } from "../data/program.js";
import { HEROES, variant } from "../data/exerciseInfo.js";
import { counts, currentExercise } from "../lib/session.js";
import { dayName, longDate } from "../lib/format.js";
import { photo, Thumb } from "./ui.jsx";

export const weekLabel = (week) => (!week ? "" : week.done ? `${week.total}-week plan done` : `Week ${week.number} of ${week.total}`);

export default function Today({ program, week, day, onDay, mode, onMode, active, doneDays, profile, images, onAvatar, onExercise, onTips, onStart, onResume, onSummary }) {
  const info = program.days[day];
  const openHere = active && active.programId === program.id && active.dayId === day;
  const openElsewhere = active && !openHere;
  const shownMode = program.singleMode ? "full" : openHere ? active.mode : mode;
  const cap = openHere ? active.cap : week;
  const list = exercisesFor(program, day, shownMode, cap);
  const sets = list.reduce((n, ex) => n + ex.sets, 0);
  const minutes = program.minutes[shownMode];
  const finished = !active && doneDays[day];
  const hero = (HEROES[program.id] || {})[day];
  const progress = active && counts(active);

  return (
    <>
      <div className="scroll">
        <header className="between" style={{ paddingTop: 12 }}>
          <div className="row" style={{ gap: 8 }}>
            <span className="h h-word">Maceta</span>
            <Dumbbell size={30} strokeWidth={2.5} aria-hidden="true" />
          </div>
          <button className="avatar" onClick={onAvatar} aria-label={`${profile.name}. Profile, program and settings`}>
            <i style={{ fontStyle: "normal" }}>{profile.name.trim()[0].toUpperCase()}</i>
            <ChevronDown size={20} />
          </button>
        </header>
        <p className="meta" style={{ marginTop: 4 }}>
          {longDate(Date.now())}
          {week && ` • ${weekLabel(week)}`}
        </p>
        <h1 className="h h-page" style={{ marginTop: 2 }}>
          Today’s workout
        </h1>

        <div className="seg gap" role="group" aria-label="Workout day" style={{ marginTop: 14 }}>
          {Object.keys(program.days).map((id) => (
            <button key={id} aria-pressed={id === day} onClick={() => onDay(id)}>
              {dayName(id)}
              {doneDays[id] && <Check size={16} strokeWidth={3} aria-label="done this week" />}
            </button>
          ))}
        </div>

        <div className="hero" style={{ marginTop: 14 }}>
          {images && hero && <img src={photo(hero)} alt="" />}
          <div>
            <h2 className="h h-hero">{info.title}</h2>
            <p className="meta" style={{ marginTop: 8 }}>
              {sets} sets • {minutes} min
            </p>
            {program.recoveryMinutes && <p className="meta">+ {program.recoveryMinutes} min recovery</p>}
          </div>
        </div>

        {!program.singleMode && (
          <div className="seg join" role="group" aria-label="Workout length" style={{ marginTop: 14 }}>
            {["full", "short"].map((m) => (
              <button key={m} aria-pressed={shownMode === m} disabled={openHere} onClick={() => onMode(m)}>
                {m} · {program.minutes[m]} min
              </button>
            ))}
          </div>
        )}
        {openHere && !program.singleMode && (
          <p className="small" style={{ marginTop: 6 }}>
            Finish the open workout to change its length.
          </p>
        )}

        {week && week.note && (
          <p className="cue" style={{ marginTop: 14 }}>
            {!week.done && <strong>{week.phase[0] + week.phase.slice(1).toLowerCase()} week. </strong>}
            {week.note}
          </p>
        )}
        {program.notes && (
          <button className="link" onClick={onTips}>
            Pain rule, recovery and tips <ChevronRight size={16} />
          </button>
        )}

        <h2 className="h h-sec" style={{ margin: "14px 0 8px" }}>
          Exercises
        </h2>
        {list.map((ex) => {
          const v = openHere ? currentExercise(active, ex.id) : variant(ex);
          return (
            <button key={ex.id} className="ex-row" onClick={() => onExercise(ex)}>
              <Thumb ex={v} show={images} />
              <span>
                <span className="h h-item">{v.name}</span>
                <span className="meta" style={{ display: "block" }}>
                  {v.equip} · {ex.sets} × {v.reps}
                </span>
              </span>
              <ChevronRight size={22} aria-hidden="true" />
            </button>
          );
        })}
        {program.recovery && (
          <p className="small rule" style={{ paddingTop: 12 }}>
            Then {program.recoveryMinutes} minutes of guided massage and stretching.
          </p>
        )}
        {info.cooldown && (
          <p className="small rule" style={{ paddingTop: 12 }}>
            <strong className="strong">Cool-down:</strong> {info.cooldown}
          </p>
        )}
      </div>

      <div className="dock">
        {active ? (
          <button className="btn" onClick={onResume}>
            <Play size={22} fill="currentColor" aria-hidden="true" />
            <span>
              {openElsewhere ? `Resume ${dayName(active.dayId)}` : "Resume workout"}
              {openElsewhere && (
                <small>
                  {active.programId !== program.id ? "Other program · " : ""}
                  {progress.done} of {progress.planned} sets done
                </small>
              )}
            </span>
          </button>
        ) : finished ? (
          <button className="btn" onClick={() => onSummary(finished)}>
            <Eye size={24} aria-hidden="true" /> View summary
          </button>
        ) : (
          <button className="btn" onClick={() => onStart(day)}>
            <Play size={22} fill="currentColor" aria-hidden="true" /> Start workout
          </button>
        )}
      </div>
    </>
  );
}
