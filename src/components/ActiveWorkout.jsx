import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRightLeft, Check, ChevronDown, ChevronRight, Dumbbell, Flag, SkipForward, Timer, Undo2 } from "lucide-react";
import { earnedMore, getProgram, restFor, startingWeight } from "../data/program.js";
import { variantsOf } from "../data/exerciseInfo.js";
import * as S from "../lib/session.js";
import { setsOf } from "../lib/stats.js";
import { clock, restText, setText, weightText } from "../lib/format.js";
import { beep, unlockSound, useStayAwake, vibrate } from "../lib/device.js";
import RestBar, { useNow } from "./RestBar.jsx";
import SetTable from "./SetTable.jsx";
import { photo, plainName } from "./ui.jsx";

function Elapsed({ session, target }) {
  const now = useNow(Boolean(session.startedAt), 1000);
  const sec = session.startedAt ? (now - session.startedAt) / 1000 : 0;
  const over = session.pos.step !== "recovery" && sec > target * 60;
  return (
    <span className={`h h-sec ${over ? "bad" : ""}`} style={{ fontVariantNumeric: "tabular-nums" }} aria-label={`Time ${clock(sec)}${over ? `, past the ${target} minute target` : ""}`}>
      {clock(sec)}
    </span>
  );
}

function StepList({ items, done, onToggle, onTimer }) {
  return items.map((it, i) => (
    <div key={it.name} className="row rule">
      <button className="step" onClick={() => onToggle(i)} aria-pressed={Boolean(done[i])}>
        <i className={`dot ${done[i] ? "on" : ""}`} aria-hidden="true">
          {done[i] && <Check size={18} strokeWidth={3} />}
        </i>
        <span>
          <span className="h h-item" style={{ display: "block" }}>
            {it.name}
          </span>
          <span className="small">{it.note}</span>
        </span>
      </button>
      {onTimer && it.sec && (
        <button className="btn2" onClick={() => onTimer(it)} aria-label={`Start ${it.sec / 60} minute timer for ${it.name}`}>
          <Timer size={18} aria-hidden="true" /> {it.sec / 60}m
        </button>
      )}
    </div>
  ));
}

export default function ActiveWorkout({ session, update, history, legacy, prefs, onDismiss, onOverview, onDetails, onSwap, onHistory, onFinish }) {
  const program = getProgram(session.programId);
  const day = program.days[session.dayId];
  const unit = prefs.units;
  const [errors, setErrors] = useState(null);
  const [said, setSaid] = useState("");
  const lastTap = useRef(0);
  useStayAwake(prefs.awake);

  const plan = S.planFor(session);
  const ex = S.currentExercise(session);
  const rows = S.setsIn(session, ex);
  const step = session.pos.step;
  const active = S.activeSet(session, ex);
  const c = S.counts(session);
  const values = rows.map((_, i) => S.valuesFor(session, ex, i, history, legacy));
  const upNext = S.nextExercise(session);
  const allDone = !S.firstOpen(session);

  // On short screens, keep the row you're about to log clear of the rest tray.
  const resting = Boolean(session.rest);
  useEffect(() => {
    const row = document.querySelector(".set-row.active");
    if (row) row.scrollIntoView({ block: "nearest" });
  }, [ex.id, active, resting, step]);

  const onZero = useCallback(() => {
    if (prefs.sound) beep();
    if (prefs.haptics) vibrate([200, 100, 200]);
  }, [prefs.sound, prefs.haptics]);

  function log() {
    const t = Date.now();
    if (active < 0 || t - lastTap.current < 500) return; // a double tap is one set
    const bad = S.validate(ex, values[active]);
    if (bad) {
      setErrors({ ...bad, set: active });
      return;
    }
    lastTap.current = t;
    setErrors(null);
    unlockSound();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    update((s) => S.logSet(s, ex, active, values[active], { autoRest: prefs.autoRest, now: t }));
    setSaid(`Set ${active + 1} of ${ex.name} logged`);
    if (prefs.haptics) vibrate(40);
  }

  function edit(i, patch) {
    setErrors(null);
    if (rows[i].done) {
      // A finished set only changes once what's typed is valid.
      const bad = S.validate(ex, { ...values[i], ...patch });
      if (bad) {
        setErrors({ ...bad, set: i });
        return;
      }
    }
    update((s) => S.editSet(s, ex, i, patch));
  }

  const header = (
    <header style={{ flex: "none", padding: "8px var(--page) 0" }}>
      <div className="row" style={{ marginLeft: -12 }}>
        <button className="icon" onClick={onDismiss} aria-label="Back to Today. The workout stays open">
          <ChevronDown size={28} />
        </button>
        <button className="between" style={{ flex: 1, minHeight: 48, minWidth: 0 }} onClick={onOverview} aria-label={`${day.title}. Open workout overview`}>
          <span className="h h-sec" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {day.title}
          </span>
          <Elapsed session={session} target={program.targetMinutes} />
        </button>
      </div>
      <div className="row" style={{ gap: 12, padding: "4px 0 12px" }}>
        <div className="track" role="progressbar" aria-label="Sets done" aria-valuemin={0} aria-valuemax={c.planned} aria-valuenow={c.done}>
          <i style={{ width: `${(c.done / c.planned) * 100}%` }} />
          {c.skipped > 0 && <b style={{ width: `${(c.skipped / c.planned) * 100}%` }} />}
        </div>
        <span className="meta">
          {c.done} of {c.planned} sets{c.skipped > 0 && ` · ${c.skipped} skipped`}
        </span>
      </div>
    </header>
  );

  const tray = (
    <RestBar
      rest={session.rest}
      onAdd={() => update((s) => S.addRest(s, 15))}
      onSkip={() => update((s) => ({ ...s, rest: null }))}
      onZero={onZero}
    />
  );

  if (step === "warmup") {
    const items = S.warmupFor(program, session.dayId);
    return (
      <>
        {header}
        <div className="scroll rule slide" style={{ paddingTop: 14 }}>
          <span className="chip">Warm-up · {program.warmupMinutes} min</span>
          <h1 className="h h-ex" style={{ margin: "6px 0 10px" }}>
            Wake up the hips
          </h1>
          <StepList items={items} done={session.warmup} onToggle={(i) => update((s) => S.toggleStep(s, "warmup", i))} />
          <p className="small rule" style={{ paddingTop: 12 }}>
            The clock starts when you tick the first one.
          </p>
        </div>
        <div className="dock last">
          <button className="btn" onClick={() => update((s) => S.goTo(s, (S.firstOpen(s) || { id: s.pos.slot }).id))}>
            <span>
              Start lifting
              <small>First: {S.currentExercise(session, (S.firstOpen(session) || plan[0]).id).name}</small>
            </span>
          </button>
        </div>
      </>
    );
  }

  if (step === "recovery") {
    const left = session.recovery.filter((x) => !x).length;
    return (
      <>
        {header}
        <div className="scroll rule slide" style={{ paddingTop: 14 }}>
          <span className="chip">Recovery · {program.recoveryMinutes} min</span>
          <h1 className="h h-ex" style={{ margin: "6px 0 10px" }}>
            Massage + stretch
          </h1>
          <StepList
            items={program.recovery}
            done={session.recovery}
            onToggle={(i) => update((s) => S.toggleStep(s, "recovery", i))}
            onTimer={(it) => {
              unlockSound();
              update((s) => S.startTimer(s, it.sec, it.name.toUpperCase()));
            }}
          />
          <p className="small rule" style={{ paddingTop: 12 }}>
            Gentle pressure, no sharp pain. Your training time stopped at the last set.
          </p>
        </div>
        <div className="dock last">
          {tray}
          <button className="btn" onClick={onFinish}>
            <Flag size={22} aria-hidden="true" />
            <span>
              Finish workout
              {left > 0 && <small>{left} recovery {left === 1 ? "step" : "steps"} left</small>}
            </span>
          </button>
        </div>
      </>
    );
  }

  const planEx = plan.find((e) => e.id === ex.slot);
  const openPlan = plan.filter((e) => !session.slots[e.id].skipped || e.id === ex.slot);
  const seconds = restFor(planEx, openPlan);
  const sup = planEx.superset;
  const partners = sup ? plan.filter((e) => e.superset && e.superset[0] === sup[0] && e.id !== ex.slot) : [];
  const category = sup && partners.length ? `Superset ${sup}` : ex.main ? "Main lift" : ex.filler ? (/warm-up/.test(ex.filler) ? "Activation" : "Between sets") : "Accessory";
  const previous = setsOf(history, ex.id)[0];
  const start = startingWeight(ex, history);
  const earned = program.coach && !session.cap ? earnedMore(ex, history) : null;
  const between = S.betweenSetsWork(session, ex);
  const canSwap = variantsOf(planEx).length > 1;
  const skipped = session.slots[ex.slot].skipped;

  return (
    <>
      {header}
      <div className={`scroll rule ${session.rest ? "resting" : ""}`} style={{ paddingTop: 12 }}>
        <div key={ex.id} className="slide">
          <span className="chip">{category}</span>
          <div className="between" style={{ alignItems: "flex-start", marginTop: 6 }}>
            <h1 className={`h h-ex ${ex.name.length > 14 ? "long" : ""}`}>{ex.name}</h1>
            {canSwap && (
              <button className="icon" onClick={() => onSwap(ex)} aria-label={`Swap ${ex.name}`}>
                <ArrowRightLeft size={26} />
              </button>
            )}
          </div>
          <p className="meta" style={{ marginBottom: 10 }}>
            Target {ex.reps} {!ex.timed && !/step/.test(ex.reps) && (ex.carry ? "steps" : "reps")}
            {seconds !== null && ` · ${restText(seconds)}`}
          </p>
          {ex.filler && (
            <p className="cue" style={{ marginBottom: 10 }}>
              Do these {ex.filler}.
            </p>
          )}
          {prefs.images &&
            (ex.img ? (
              <button className="strip" onClick={() => onDetails(planEx)} aria-label={`How to do ${ex.name}`}>
                <img src={photo(ex.strip || `${ex.img}-1`)} alt="" style={{ objectPosition: ex.pos || "50% 40%" }} />
              </button>
            ) : (
              <button className="strip tile" onClick={() => onDetails(planEx)} aria-label={`How to do ${ex.name}`}>
                <Dumbbell size={40} />
              </button>
            ))}

          <button className="between" style={{ width: "100%", minHeight: 48 }} onClick={() => onHistory(ex)} disabled={!previous}>
            <span className="meta strong">
              {previous ? `Last time ${previous.sets.map((s) => setText(s, ex, unit)).filter((t, i, a) => i === 0 || t !== a[i - 1]).join(", ")}` : "First time logging this one"}
            </span>
            {previous && <ChevronRight size={18} aria-hidden="true" style={{ flex: "none" }} />}
          </button>
          {start && (
            <p className="cue" style={{ marginBottom: 10 }}>
              Start around {weightText(start.start, unit)} {unit}. Your best {start.name.toLowerCase()} lately was {weightText(start.best, unit)}.
            </p>
          )}
          {earned && (
            <p className="cue" style={{ marginBottom: 10 }}>
              Every set hit {earned.reps} at {weightText(earned.from, unit)} {unit}. If nothing hurt, go up {unit === "kg" ? "2.5 kg" : "5 lb"} today.
            </p>
          )}

          <SetTable
            ex={ex}
            rows={rows}
            active={active}
            values={values}
            errors={errors}
            unit={unit}
            onEdit={edit}
            onUnmark={(i) => update((s) => S.unmark(s, ex, i))}
            onPick={(i) => update((s) => S.goTo(s, ex.slot, { set: i }))}
            onLog={log}
            nameOf={(id) => plainName(id, "")}
          />

          <div className="hide-typing">
            {between && (
              <button className="pick" style={{ marginTop: 12 }} onClick={() => update((s) => S.goTo(s, between.id, active >= 0 ? { returnTo: ex.slot } : {}))}>
                <span>
                  <span className="meta">While you rest</span>
                  <span className="h h-item" style={{ display: "block" }}>
                    {S.currentExercise(session, between.id).name} · {S.statusOf(session, between).done}/{between.sets}
                  </span>
                </span>
                <ChevronRight size={22} aria-hidden="true" />
              </button>
            )}
            {partners.length > 0 && (
              <p className="small" style={{ marginTop: 12 }}>
                Superset with {partners.map((p) => S.currentExercise(session, p.id).name).join(" and ")}. Maceta switches for you.
              </p>
            )}
            <p className="small" style={{ marginTop: 12 }}>
              {ex.note}
            </p>
            {ex.swap && (
              <p className="small" style={{ marginTop: 4 }}>
                <strong className="strong">If it hurts:</strong> {ex.swap}
              </p>
            )}
            <div className="row" style={{ gap: 20, flexWrap: "wrap", marginTop: 6 }}>
              {session.last && (
                <button className="link" onClick={() => update((s) => S.undoLast(s))}>
                  <Undo2 size={18} /> Undo last set
                </button>
              )}
              {active >= 0 && !skipped && (
                <button className="link" onClick={() => update((s) => S.setSkipped(s, ex.slot, true))}>
                  <SkipForward size={18} /> Skip exercise
                </button>
              )}
              {!prefs.autoRest && !session.rest && seconds > 0 && (
                <button
                  className="link"
                  onClick={() => {
                    unlockSound();
                    update((s) => S.startTimer(s, seconds, "REST"));
                  }}
                >
                  <Timer size={18} /> Start rest
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="dock last">
        {tray}
        {active >= 0 && !skipped ? (
          <button className="btn" onClick={log}>
            <Check size={26} strokeWidth={3} aria-hidden="true" /> Log set {active + 1}
          </button>
        ) : upNext ? (
          <button className="btn" onClick={() => update((s) => S.goTo(s, upNext.id))}>
            <span>
              Next exercise
              <small>{S.currentExercise(session, upNext.id).name}</small>
            </span>
          </button>
        ) : skipped && active >= 0 && c.done === 0 ? (
          <button className="btn" onClick={() => update((s) => S.setSkipped(s, ex.slot, false))}>
            Resume exercise
          </button>
        ) : session.recovery.length > 0 && allDone ? (
          <button className="btn" onClick={() => update((s) => S.goToStep(s, "recovery"))}>
            <span>
              Start recovery
              <small>{program.recoveryMinutes} min massage and stretching</small>
            </span>
          </button>
        ) : (
          <button className="btn" onClick={onFinish}>
            <Flag size={22} aria-hidden="true" /> Finish workout
          </button>
        )}
      </div>
      <span role="status" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
        {said}
      </span>
    </>
  );
}
