// Program list + the rules shared by every program.
//
// The workouts themselves live in ./programs/. To add a program: copy a file
// there, give it a new `id` and new exercise ids, and add it to PROGRAMS.
//
// Program fields:
//   id, name, tagline       -> id is saved with every session; never change it
//   targetMinutes           -> session clock turns red past this
//   minutes                 -> { full, short } shown on Today
//   singleMode: true        -> one version of each day, no Full/Short switch
//   warmup                  -> optional checklist [{ name, note }] for every day
//                              (a day can add its own with `warmup`)
//   recovery, recoveryMinutes -> optional checklist after the last set [{ name, note, sec }]
//   weekCount               -> plan length in weeks, when there is no `weeks`
//   weeks, afterBlock       -> optional week-by-week plan [{ phase, note, maxSets, accessorySets }]
//   coach: true             -> opens on the next day in the rotation and says when
//                              a lift has earned more weight
//   notes                   -> optional "how to run it" list [{ title, text }]
//   days                    -> { day1: { label, title, cooldown, exercises }, ... }
//
// Photos, instructions, equipment and swap choices: ./exerciseInfo.js
//
// Optional exercise fields:
//   timed: true       -> text input for time (e.g. "40s") instead of weight/reps
//   repsOnly: true    -> reps input only, no weight (bands, bodyweight)
//   carry: true       -> weight + steps; charted by weight, adds no lb volume
//   tags: ["vmo"]     -> VMO badge; startup check warns if a program has none
//   superset: "A1"    -> shown as "(Superset A1)" in the title. Partners share
//                        the letter and sit next to each other in the list.
//   filler: "..."     -> done during another lift's rest, e.g. "between bench sets"
//   main: true        -> main lift: 2 min rest (other straight sets get 90s)
//   short: false      -> hidden in Short mode
//   shortSets: 2      -> number of sets in Short mode
//   swap: "..."       -> what to do instead if a joint complains
//   from: { id, pct } -> suggests a starting weight from another program's lift

import { fullBody } from "./programs/fullBody.js";
import { raiz } from "./programs/raiz.js";

export const PROGRAMS = [raiz, fullBody];
export const DEFAULT_PROGRAM_ID = fullBody.id;

export function getProgram(id) {
  return PROGRAMS.find((p) => p.id === id) || fullBody;
}

// Exercises for a day in the given mode ("full" | "short"), with Short-mode
// set counts applied. `cap` is the week entry: maxSets limits main lifts and
// accessorySets (or maxSets) limits the rest during a recovery week.
export function exercisesFor(program, dayId, mode, cap) {
  return program.days[dayId].exercises
    .filter((ex) => mode !== "short" || ex.short !== false)
    .map((ex) => {
      let sets = mode === "short" && ex.shortSets ? ex.shortSets : ex.sets;
      const limit = cap && ((!ex.main && cap.accessorySets) || cap.maxSets);
      if (limit) sets = Math.min(sets, limit);
      return sets === ex.sets ? ex : { ...ex, sets };
    });
}

// --- Programs in history ---------------------------------------------------
// Sessions logged before programs existed have no programId: they all belong
// to the original program.
export function sessionsFor(history, programId) {
  return history.filter((h) => (h.programId || DEFAULT_PROGRAM_ID) === programId);
}

// Which week of the block you're in. Counted in sessions (3 = one week), so a
// missed week pauses the plan instead of skipping ahead.
export function weekInfo(program, sessionCount) {
  const total = program.weeks ? program.weeks.length : program.weekCount;
  if (!total) return null;
  const n = Math.floor(sessionCount / Object.keys(program.days).length) + 1;
  if (n > total) return { ...(program.afterBlock || {}), number: total, total, done: true };
  return { ...(program.weeks ? program.weeks[n - 1] : {}), number: n, total, done: false };
}

// Suggested starting weight for a lift that has a cousin in another program:
// `from: { id, pct }` -> best top set of its last 4 sessions x pct (so one light
// day doesn't drag it down). Stops once this program has its own weight.
export function startingWeight(ex, history) {
  if (!ex.from) return null;
  const tops = (id) =>
    history
      .flatMap((h) => (h.exercises || []).filter((x) => x.id === id && x.topWeight > 0))
      .slice(0, 4);
  if (tops(ex.id).length) return null;
  const recent = tops(ex.from.id);
  if (!recent.length) return null;
  const best = recent.reduce((a, b) => (b.topWeight > a.topWeight ? b : a));
  return {
    best: best.topWeight,
    name: best.name.split(" (")[0],
    start: Math.max(5, Math.round((best.topWeight * ex.from.pct) / 5) * 5),
  };
}

// "You've earned more weight": true when every set of this lift last time was at
// the same weight and hit the top of the rep range ("6–10" -> 10).
export function earnedMore(ex, history) {
  if (ex.timed || ex.repsOnly || ex.carry) return null;
  const last = history.find((h) => (h.sets || []).some((s) => s.exerciseId === ex.id));
  if (!last) return null;
  const sets = last.sets.filter((s) => s.exerciseId === ex.id);
  const top = Math.max(...(String(ex.reps).match(/\d+/g) || []).map(Number));
  const w = Number(sets[0].weight);
  const ok = sets.length >= 2 && w > 0 && sets.every((s) => Number(s.weight) === w && Number(s.reps) >= top);
  return ok ? { from: w, reps: top } : null;
}

// Next day in the rotation, picking up after the last logged one.
export function nextDay(program, sessions) {
  const ids = Object.keys(program.days);
  const last = sessions[0];
  return last ? ids[(ids.indexOf(last.dayId) + 1) % ids.length] : ids[0];
}

// Title suffix: "(Superset A1)" only when a partner is also showing, or the
// filler instruction. Exercises listed in the same mode are passed in.
export function titleSuffix(ex, visible) {
  if (ex.superset) {
    const letter = ex.superset[0];
    const partners = visible.filter((e) => e.superset && e.superset[0] === letter).length;
    if (partners > 1) return `(Superset ${ex.superset})`;
  }
  if (ex.filler) return `(${ex.filler})`;
  return "";
}

// --- Rest rules (keep sessions at ~40–45 min of lifting) -------------------
// Main lifts 2 min · straight accessories 90s · supersets: no rest between
// partners, 75s after each full round · fillers: none (done during rests).
function supersetGroup(ex, visible) {
  if (!ex.superset) return null;
  const group = visible.filter((e) => e.superset && e.superset[0] === ex.superset[0]);
  return group.length > 1 ? group : null;
}

export function restFor(ex, visible) {
  if (ex.filler) return null;
  const group = supersetGroup(ex, visible);
  if (group) return group[group.length - 1].id === ex.id ? 75 : 0;
  return ex.main ? 120 : 90;
}

export function restLabel(ex, visible) {
  const r = restFor(ex, visible);
  if (r === null) return "";
  if (r === 0) return "no rest — go to partner";
  if (r === 75) return "rest 75s after round";
  return r === 120 ? "rest 2 min" : "rest 90s";
}

// Startup check: every program should include at least one VMO exercise.
PROGRAMS.forEach((p) => {
  const hasVmo = Object.values(p.days).some((d) => d.exercises.some((e) => e.tags && e.tags.includes("vmo")));
  if (!hasVmo && typeof console !== "undefined") {
    console.warn(`Maceta: no exercise in "${p.name}" is tagged 'vmo'. Add at least one VMO-focused exercise.`);
  }
});
