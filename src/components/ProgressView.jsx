import React, { useState } from "react";
import { Check, ChevronDown, ChevronRight, Trophy } from "lucide-react";
import { PROGRAMS, getProgram } from "../data/program.js";
import { METRICS, allTimeRecords, metricsFor, series, since, weeklyDays, weightsOf } from "../lib/stats.js";
import { bigNumber, dayName, setText, shortDate, toDisplay, volumeText, weightText } from "../lib/format.js";
import TrendChart from "./TrendChart.jsx";
import { variantsOf } from "../data/exerciseInfo.js";
import { weekLabel } from "./Today.jsx";

function Plan({ program, week, run }) {
  const per = Object.keys(program.days).length;
  const total = week.total * per;
  const done = Math.min(run.length, total);
  const oldest = [...run].reverse();
  return (
    <section>
      <h1 className="h h-page" style={{ paddingTop: 14 }}>
        Progress
      </h1>
      <p className="meta">
        {program.name} • {weekLabel(week)}
      </p>
      <div className="between" style={{ margin: "12px 0" }}>
        <div className="track" role="progressbar" aria-label="Plan completed" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <i style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <span className="meta">{Math.round((done / total) * 100)}%</span>
      </div>
      <p className="small" style={{ marginBottom: 12 }}>
        {done} of {total} workouts done, {total - done} to go
        {run.length > total && `. ${run.length - total} extra since you finished the plan`}
      </p>
      <div className="weeks">
        {Array.from({ length: week.total }, (_, w) => (
          <div key={w}>
            <span className="meta">Week {w + 1}</span>
            <div className="pips">
              {Array.from({ length: per }, (_, d) => {
                const n = w * per + d;
                const h = oldest[n];
                return (
                  <span key={d} className={`pip ${h ? "on" : n === run.length ? "next" : ""}`}>
                    {h && <Check size={13} strokeWidth={3} aria-hidden="true" />}
                    {h ? dayName(h.dayId) : n === run.length ? "Next" : <span aria-label="to do">·</span>}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Consistency({ history }) {
  const weeks = weeklyDays(history);
  const top = Math.max(3, ...weeks.map((w) => w.days));
  return (
    <section style={{ marginTop: 28 }}>
      <h2 className="h h-sec">Days trained per week</h2>
      <div className="bars" style={{ marginTop: 10 }} role="img" aria-label={weeks.map((w) => `week of ${shortDate(w.from)}: ${w.days}`).join(", ")}>
        {weeks.map((w, i) => (
          <div key={i}>
            <span className="meta strong">{w.days}</span>
            <i style={{ height: 4 + (w.days / top) * 56, background: w.days ? undefined : "var(--border)" }} />
            <span style={{ font: "500 0.6875rem var(--mono)", color: "var(--muted)" }}>
              {w.from.getMonth() + 1}/{w.from.getDate()}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

// Every variation that has been logged, grouped by program.
function loggedExercises(history) {
  const seen = new Set(history.flatMap((h) => (h.exercises || []).filter((e) => e.setsCompleted > 0).map((e) => e.id)));
  return PROGRAMS.map((p) => ({
    program: p,
    list: Object.values(p.days)
      .flatMap((d) => d.exercises)
      .flatMap(variantsOf)
      .filter((v) => seen.has(v.id)),
  })).filter((g) => g.list.length);
}

function Lifts({ history, unit, program, onOpen }) {
  const groups = loggedExercises(history);
  const own = groups.find((g) => g.program.id === program.id) || groups[0];
  const firstMain = own && (own.list.find((e) => e.main) || own.list[0]);
  const [picked, setPicked] = useState(null);
  const [weeks, setWeeks] = useState(12);
  const [metric, setMetric] = useState("heaviest");
  const [weight, setWeight] = useState(null);
  const [point, setPoint] = useState(null);
  if (!firstMain) return null;

  const all = groups.flatMap((g) => g.list);
  const ex = all.find((e) => e.id === picked) || firstMain;
  const allowed = metricsFor(history, ex.id);
  const m = allowed.includes(metric) ? metric : allowed[0];
  const weights = weightsOf(history, ex.id);
  const at = weights.includes(weight) ? weight : weights[0];
  const points = series(since(history, weeks), ex.id, m, at);
  const sel = point != null && point < points.length ? point : points.length - 1;
  const p = points[sel];
  const isReps = m === "reps" || m === "count";
  const format = (v) => (isReps ? `${v}${ex.timed ? "s" : ""}` : m === "best" || m === "volume" ? bigNumber(toDisplay(v, unit)) : weightText(Math.round(v * 10) / 10, unit));
  const rec = allTimeRecords(history, ex.id);
  const reset = (fn) => (v) => {
    fn(v);
    setPoint(null);
  };
  const pick = reset(setMetric);
  const range = reset(setWeeks);

  return (
    <section style={{ marginTop: 28 }}>
      <h2 className="h h-sec" style={{ marginBottom: 8 }}>
        Lifts
      </h2>
      <div style={{ position: "relative" }}>
        <select className="field text" aria-label="Exercise" value={ex.id} onChange={(e) => reset(setPicked)(e.target.value)}>
          {groups.map((g) => (
            <optgroup key={g.program.id} label={g.program.name}>
              {g.list.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <ChevronDown size={20} aria-hidden="true" style={{ position: "absolute", right: 12, top: 16, pointerEvents: "none" }} />
      </div>
      <div className="seg join" role="group" aria-label="Time range" style={{ margin: "10px 0" }}>
        {[
          [4, "4 weeks"],
          [12, "12 weeks"],
          [0, "All time"],
        ].map(([w, text]) => (
          <button key={w} style={{ borderRadius: w === 12 ? 0 : undefined, fontSize: "0.8125rem" }} aria-pressed={weeks === w} onClick={() => range(w)}>
            {text}
          </button>
        ))}
      </div>
      {allowed.length > 1 && (
        <div className="scroll-x" role="group" aria-label="What to chart">
          {METRICS.filter((x) => allowed.includes(x.id)).map((x) => (
            <button key={x.id} className="pill" aria-pressed={m === x.id} onClick={() => pick(x.id)}>
              {x.id === "reps" ? `Reps at ${weightText(at, unit)} ${unit}` : x.label}
            </button>
          ))}
        </div>
      )}
      {m === "reps" && weights.length > 1 && (
        <div className="scroll-x" role="group" aria-label="Weight">
          {weights.map((w) => (
            <button key={w} className="pill" aria-pressed={w === at} onClick={() => reset(setWeight)(w)}>
              {weightText(w, unit)} {unit}
            </button>
          ))}
        </div>
      )}
      {p ? (
        <>
          <div style={{ marginTop: 8 }}>
            <TrendChart points={points} selected={sel} onSelect={setPoint} format={format} label={`${ex.name} over time`} />
          </div>
          <button className="line" onClick={() => onOpen(p.session)}>
            <span>
              <span className="meta">{shortDate(p.session.date)}</span>
              <span className="h h-item" style={{ display: "block" }}>
                {isReps ? `${p.value} ${ex.timed ? "seconds" : "reps"}` : `${format(p.value)} ${unit}`}
                {m === "e1rm" && " estimated"}
              </span>
              {p.set && !isReps && <span className="small">{setText(p.set, ex, unit)}</span>}
            </span>
            <ChevronRight size={20} aria-label="Open workout" />
          </button>
        </>
      ) : (
        <p className="small" style={{ padding: "20px 0" }}>
          Nothing logged for this in {weeks ? `the last ${weeks} weeks` : "your history"}. Try a longer range.
        </p>
      )}

      <h3 className="h h-item rule" style={{ paddingTop: 14, marginTop: 6 }}>
        <Trophy size={18} aria-hidden="true" style={{ display: "inline", marginRight: 8, verticalAlign: -2 }} />
        Records
      </h3>
      <div className="facts" style={{ marginTop: 8 }}>
        {rec.heaviest && (
          <>
            <span className="meta">Heaviest</span>
            <span>
              {setText(rec.heaviest, ex, unit)} <span className="small">{shortDate(rec.heaviest.date)}</span>
            </span>
          </>
        )}
        {rec.reps && (
          <>
            <span className="meta">{ex.timed ? "Longest" : "Most reps"}</span>
            <span>
              {setText(rec.reps, ex, unit)} <span className="small">{shortDate(rec.reps.date)}</span>
            </span>
          </>
        )}
        {rec.volume && (
          <>
            <span className="meta">Most volume</span>
            <span>
              {volumeText(rec.volume.volume, unit)} <span className="small">{shortDate(rec.volume.date)}</span>
            </span>
          </>
        )}
        {!rec.heaviest && !rec.reps && !rec.volume && <span className="small">No set details yet.</span>}
      </div>
    </section>
  );
}

export default function ProgressView({ history, program, week, run, unit, onOpen }) {
  const [shown, setShown] = useState(8);
  return (
    <div className="scroll">
      {week && <Plan program={program} week={week} run={run} />}
      {history.length === 0 ? (
        <p style={{ marginTop: 28 }}>Finish your first workout and your lifts, records and history show up here.</p>
      ) : (
        <>
          <Consistency history={history} />
          <Lifts key={program.id} history={history} unit={unit} program={program} onOpen={onOpen} />
          <section style={{ marginTop: 28 }}>
            <h2 className="h h-sec" style={{ marginBottom: 8 }}>
              History
            </h2>
            {history.slice(0, shown).map((h, i) => (
              <button key={h.id || h.date + i} className="line" onClick={() => onOpen(h)}>
                <span style={{ minWidth: 0 }}>
                  <span className="h h-item" style={{ display: "block" }}>
                    {h.dayTitle}
                  </span>
                  <span className="small">
                    {shortDate(h.date)} · {getProgram(h.programId).name}
                    <br />
                    {h.setsCompleted}/{h.totalSets} sets{h.durationMin ? ` · ${h.durationMin} min` : ""}
                    {h.volume ? ` · ${volumeText(h.volume, unit)}` : ""}
                  </span>
                </span>
                <ChevronRight size={20} aria-hidden="true" style={{ flex: "none" }} />
              </button>
            ))}
            {history.length > shown && (
              <button className="btn2 wide" style={{ marginTop: 8 }} onClick={() => setShown(shown + 20)}>
                Show more
              </button>
            )}
          </section>
        </>
      )}
    </div>
  );
}
