// One open workout, as plain data. Every function returns a new session, so the
// whole thing can be saved after each change and picked up again anywhere.
//
// session = {
//   id, programId, dayId, mode, week, cap,   what is being trained
//   startedAt, lastLogAt                     ms; the clock starts at the first set
//   pos: { step: "warmup"|"lift"|"recovery", slot, set }   where you are
//   warmup: [bool], recovery: [bool]
//   slots: { [exerciseId]: { variant, skipped, sets: [{ w, r, done, ex, at }] } }
//   rest: { endsAt, total, label } | null
//   last: what Undo needs | null
// }
// Weights are always stored in lb (or a band label). `undefined` = not touched
// yet, so a suggestion is shown; "" = cleared on purpose.

import { exercisesFor, getProgram, restFor, startingWeight } from "../data/program.js";
import { variant } from "../data/exerciseInfo.js";
import { makeProfileId } from "./profiles.js";
import { setsOf } from "./stats.js";

export function warmupFor(program, dayId) {
  return program.warmup ? [...program.warmup, ...(program.days[dayId].warmup || [])] : [];
}

export function planFor(session) {
  return exercisesFor(getProgram(session.programId), session.dayId, session.mode, session.cap);
}

const blankSets = (n) => Array.from({ length: n }, () => ({ done: false }));

export function createSession({ program, dayId, mode, week }) {
  const cap = week && week.maxSets ? { maxSets: week.maxSets, accessorySets: week.accessorySets } : null;
  const base = { programId: program.id, dayId, mode, cap };
  const plan = planFor(base);
  const warmup = warmupFor(program, dayId).map(() => false);
  const slots = {};
  plan.forEach((ex) => {
    slots[ex.id] = { variant: ex.id, skipped: false, sets: blankSets(ex.sets) };
  });
  return {
    ...base,
    id: makeProfileId(),
    week: week && !week.done ? week.number : null,
    createdAt: Date.now(),
    startedAt: null,
    lastLogAt: null,
    pos: { step: warmup.length ? "warmup" : "lift", slot: plan[0].id },
    warmup,
    recovery: (program.recovery || []).map(() => false),
    slots,
    rest: null,
    last: null,
  };
}

// Fills gaps if the program file changed while a workout was open.
export function normalize(session) {
  const plan = planFor(session);
  const slots = { ...session.slots };
  plan.forEach((ex) => {
    const s = slots[ex.id] || { variant: ex.id, skipped: false, sets: [] };
    slots[ex.id] = s.sets.length >= ex.sets ? s : { ...s, sets: [...s.sets, ...blankSets(ex.sets - s.sets.length)] };
  });
  const slot = slots[session.pos.slot] ? session.pos.slot : plan[0].id;
  return { ...session, slots, pos: { ...session.pos, slot } };
}

// --- Reading ----------------------------------------------------------------

export const setsIn = (session, ex) => session.slots[ex.slot || ex.id].sets.slice(0, ex.sets);
const isOpen = (session, ex) => !session.slots[ex.id].skipped && setsIn(session, ex).some((s) => !s.done);

export function counts(session) {
  let planned = 0;
  let done = 0;
  let skipped = 0;
  planFor(session).forEach((ex) => {
    const sets = setsIn(session, ex);
    const d = sets.filter((s) => s.done).length;
    planned += sets.length;
    done += d;
    if (session.slots[ex.id].skipped) skipped += sets.length - d;
  });
  return { planned, done, skipped, left: planned - done - skipped };
}

export function statusOf(session, ex) {
  const sets = setsIn(session, ex);
  const done = sets.filter((s) => s.done).length;
  const state =
    done === sets.length
      ? "completed"
      : session.slots[ex.id].skipped
        ? "skipped"
        : session.pos.step === "lift" && session.pos.slot === ex.id
          ? "current"
          : "pending";
  return { done, planned: sets.length, state };
}

// The row the next tap will log: the one picked by hand, else the first open one.
export function activeSet(session, ex) {
  const sets = setsIn(session, ex);
  const picked = session.pos.set;
  if (picked != null && sets[picked] && !sets[picked].done) return picked;
  return sets.findIndex((s) => !s.done);
}

function groupOf(ex, plan) {
  if (!ex.superset) return [ex];
  return plan.filter((e) => e.superset && e.superset[0] === ex.superset[0]);
}

// "between bench sets" work belongs to the lift listed just before it.
export function betweenSetsWork(session, ex) {
  const plan = planFor(session);
  const next = plan[plan.findIndex((e) => e.id === ex.slot) + 1];
  if (!next || !next.filler || /warm-up/.test(next.filler) || !isOpen(session, next)) return null;
  return next;
}

export function nextExercise(session) {
  const plan = planFor(session);
  const i = plan.findIndex((e) => e.id === session.pos.slot);
  return [...plan.slice(i + 1), ...plan.slice(0, i)].find((e) => isOpen(session, e)) || null;
}

export const firstOpen = (session) => planFor(session).find((e) => isOpen(session, e)) || null;

const firstNumber = (text) => {
  const m = String(text).match(/\d+/);
  return m ? Number(m[0]) : undefined;
};

// Prefill: your own unsaved edit → today's last set, if you changed the weight
// today → the same set last time → the program's default → blank.
export function valuesFor(session, ex, idx, history, legacy) {
  const sets = setsIn(session, ex);
  const row = sets[idx];
  if (row.done) return { w: row.w, r: row.r };

  const lastTime = setsOf(history, ex.id)[0];
  const at = (i) => lastTime && (lastTime.sets.find((s) => s.set === i + 1) || lastTime.sets[lastTime.sets.length - 1]);
  const ref = at(idx);
  const doneToday = sets.map((s, i) => ({ ...s, i })).filter((s) => s.done && s.ex === ex.id);
  const today = doneToday.sort((a, b) => b.at - a.at)[0];
  const old = legacy && legacy[ex.id] && legacy[ex.id][idx];

  let w;
  let r;
  if (today && (!ref || at(today.i).w !== today.w)) {
    w = today.w;
    r = today.r;
  } else if (ref) {
    w = ref.w;
    r = ref.r;
  } else {
    const start = startingWeight(ex, history);
    w = (old && Number(old.weight)) || (start ? start.start : undefined);
    r = (old && firstNumber(old.reps)) || firstNumber(ex.reps);
  }
  return { w: row.w !== undefined ? row.w : w, r: row.r !== undefined ? row.r : r };
}

export function validate(ex, { w, r }) {
  const errors = {};
  const reps = Number(r);
  if (r === "" || r == null || !Number.isInteger(reps) || reps < 1 || reps > 3600) {
    errors.r = ex.timed ? "Enter the seconds" : ex.carry ? "Enter the steps" : "Enter the reps";
  }
  if (!ex.timed) {
    const empty = w === "" || w == null;
    const n = Number(w);
    if (empty ? !(ex.band || ex.repsOnly) : Number.isFinite(n) ? n < 0 || n > 2000 : !ex.band) {
      errors.w = empty ? "Enter the weight" : "Check the weight";
    }
  }
  return Object.keys(errors).length ? errors : null;
}

// --- Changing ---------------------------------------------------------------

function patchSlot(session, id, patch) {
  return { ...session, slots: { ...session.slots, [id]: { ...session.slots[id], ...patch } } };
}

function patchSet(session, id, idx, patch) {
  return patchSlot(session, id, {
    sets: session.slots[id].sets.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
  });
}

export const editSet = (session, ex, idx, patch) => patchSet(session, ex.slot, idx, patch);

export function startClock(session, now = Date.now()) {
  return session.startedAt ? session : { ...session, startedAt: now };
}

export function logSet(session, ex, idx, { w, r }, { autoRest = true, now = Date.now() } = {}) {
  if (session.slots[ex.slot].sets[idx].done) return session;
  const plan = planFor(session);
  const open = plan.filter((e) => !session.slots[e.id].skipped || e.id === ex.slot);
  const planned = plan.find((e) => e.id === ex.slot);
  const last = { slot: ex.slot, set: idx, pos: session.pos, rest: session.rest, startedAt: session.startedAt, lastLogAt: session.lastLogAt };

  let next = patchSet(startClock(session, now), ex.slot, idx, {
    w: ex.timed || w == null ? "" : w,
    r: Number(r),
    done: true,
    ex: ex.id,
    at: now,
  });
  next = patchSlot(next, ex.slot, { skipped: false });
  next.last = last;
  next.lastLogAt = now;

  // Where next: back to the lift this was done between, else the superset
  // partner that is furthest behind, else stay.
  let slot = ex.slot;
  const back = session.pos.returnTo;
  if (back && isOpen(next, plan.find((e) => e.id === back))) {
    slot = back;
  } else {
    const doneIn = (e) => setsIn(next, e).filter((s) => s.done).length;
    const partners = groupOf(planned, open).filter((e) => isOpen(next, e));
    if (partners.length) slot = partners.reduce((a, b) => (doneIn(b) < doneIn(a) ? b : a)).id;
  }
  next.pos = { step: "lift", slot };

  // Rest: the program's rule. Fillers leave the running timer alone.
  const seconds = restFor(planned, open);
  if (!firstOpen(next)) next.rest = null;
  else if (seconds !== null) {
    next.rest = seconds > 0 && autoRest ? { endsAt: now + seconds * 1000, total: seconds, label: "REST" } : null;
  }
  return next;
}

export function undoLast(session) {
  if (!session.last) return session;
  const { slot, set, pos, rest, startedAt, lastLogAt } = session.last;
  return {
    ...patchSet(session, slot, set, { done: false, ex: undefined, at: undefined }),
    pos: { ...pos, set },
    rest,
    startedAt,
    lastLogAt,
    last: null,
  };
}

export function unmark(session, ex, idx) {
  return {
    ...patchSet(session, ex.slot, idx, { done: false, ex: undefined, at: undefined }),
    pos: { step: "lift", slot: ex.slot, set: idx },
    last: null,
  };
}

export function goTo(session, slot, extra = {}) {
  return { ...session, pos: { step: "lift", slot, ...extra } };
}

export const goToStep = (session, step) => ({ ...session, pos: { ...session.pos, step } });

export function toggleStep(session, kind, i) {
  const list = session[kind].map((v, k) => (k === i ? !v : v));
  const next = { ...session, [kind]: list };
  return kind === "warmup" ? startClock(next) : next;
}

export function setSkipped(session, slot, skipped) {
  const next = patchSlot(session, slot, { skipped });
  if (!skipped) return goTo(next, slot);
  if (next.pos.slot !== slot) return next;
  const to = nextExercise(next);
  return to ? goTo(next, to.id) : next;
}

// Sets already logged keep the variation they were done with. Only the ones
// still open switch, and their half-typed values are dropped.
export function swapTo(session, slot, variantId) {
  const s = session.slots[slot];
  if (s.variant === variantId) return session;
  return {
    ...patchSlot(session, slot, {
      variant: variantId,
      sets: s.sets.map((x) => (x.done ? x : { done: false })),
    }),
    last: null,
  };
}

export const currentExercise = (session, slot = session.pos.slot) => {
  const ex = planFor(session).find((e) => e.id === slot);
  return variant(ex, session.slots[slot].variant);
};

export function addRest(session, seconds) {
  if (!session.rest) return session;
  const from = Math.max(session.rest.endsAt, Date.now());
  return { ...session, rest: { ...session.rest, endsAt: from + seconds * 1000, total: session.rest.total + seconds } };
}

export function startTimer(session, seconds, label) {
  return { ...session, rest: { endsAt: Date.now() + seconds * 1000, total: seconds, label } };
}

// --- Finishing --------------------------------------------------------------

// The history entry. Same fields and same volume math as before 2.0 (reps-only,
// timed and carry sets add no volume), plus notes, skipped work and swaps.
export function toEntry(session, now = Date.now()) {
  const program = getProgram(session.programId);
  const day = program.days[session.dayId];
  const breakdown = [];
  const sets = [];
  const unfinished = [];

  planFor(session).forEach((ex) => {
    const rows = setsIn(session, ex);
    const byVariant = new Map([[session.slots[ex.id].variant, []]]);
    rows.forEach((s, i) => {
      if (!s.done) return;
      if (!byVariant.has(s.ex)) byVariant.set(s.ex, []);
      byVariant.get(s.ex).push({ ...s, i });
    });
    byVariant.forEach((list, id) => {
      const v = variant(ex, id);
      const counted = !(v.timed || v.repsOnly || v.carry);
      const num = (s) => (Number.isFinite(parseFloat(s.w)) ? parseFloat(s.w) : 0);
      breakdown.push({
        id,
        name: v.fullName,
        setsCompleted: list.length,
        volume: counted ? Math.round(list.reduce((sum, s) => sum + num(s) * s.r, 0)) : 0,
        topWeight: list.reduce((m, s) => Math.max(m, num(s)), 0),
      });
      list.forEach((s) => {
        const w = Number(s.w);
        const isNumber = s.w !== "" && s.w != null && Number.isFinite(w);
        sets.push({
          exerciseId: id,
          exercise: v.fullName,
          setNumber: s.i + 1,
          weight: isNumber ? w : "",
          ...(!isNumber && s.w ? { band: String(s.w) } : {}),
          reps: s.r,
          volume: counted && isNumber ? Math.round(w * s.r) : 0,
        });
      });
    });
    const open = rows.filter((s) => !s.done).length;
    if (open) unfinished.push({ name: variant(ex, session.slots[ex.id].variant).name, open, planned: rows.length, skipped: session.slots[ex.id].skipped });
  });

  const c = counts(session);
  // Coming back hours later to finish shouldn't count as training time.
  const end = session.lastLogAt && now - session.lastLogAt > 30 * 60000 ? session.lastLogAt : now;
  // With a recovery block, training time stops at the last set.
  const stop = session.recovery.length ? session.lastLogAt || end : end;
  return {
    id: session.id,
    date: new Date(now).toISOString(),
    programId: program.id,
    programName: program.name,
    week: session.week,
    dayId: session.dayId,
    dayLabel: day.label,
    dayTitle: day.title,
    setsCompleted: c.done,
    totalSets: c.planned,
    volume: breakdown.reduce((sum, e) => sum + e.volume, 0),
    exercises: breakdown,
    sets,
    mode: session.mode,
    durationMin: session.startedAt ? Math.max(1, Math.round((stop - session.startedAt) / 60000)) : null,
    unfinished,
    ...(session.recovery.length
      ? { recoveryDone: session.recovery.filter(Boolean).length, recoveryTotal: session.recovery.length }
      : {}),
    notes: "",
  };
}

// A workout that was half done in the old version becomes an open workout, so
// updating the app mid-session loses nothing.
export function fromLegacy({ program, dayId, mode, week, stored, startedAt }) {
  const s = createSession({ program, dayId, mode, week });
  planFor(s).forEach((ex) => {
    (stored[ex.id] || []).slice(0, ex.sets).forEach((old, i) => {
      const w = old.weight === "" || old.weight == null ? "" : Number(old.weight);
      const r = firstNumber(old.reps);
      if (old.done && r) s.slots[ex.id].sets[i] = { w, r, done: true, ex: ex.id, at: startedAt + i };
    });
  });
  const first = firstOpen(s);
  return { ...s, startedAt, lastLogAt: startedAt, pos: { step: "lift", slot: first ? first.id : planFor(s)[0].id } };
}
