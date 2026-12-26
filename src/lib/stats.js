// Everything Progress, the summary and "last time" read from saved history.
// History is newest-first. Weights are lb.

// Sessions containing this exercise variation, newest first:
// [{ session, sets: [{ set, w, r, band }] }]
export function setsOf(history, id) {
  const out = [];
  history.forEach((h) => {
    const sets = (h.sets || [])
      .filter((s) => s.exerciseId === id)
      .map((s) => ({
        set: s.setNumber,
        w: s.band || (s.weight === "" || s.weight == null ? "" : Number(s.weight)),
        r: parseInt(s.reps, 10) || 0,
      }));
    if (sets.length) out.push({ session: h, sets });
  });
  return out;
}

const weighted = (sets) => sets.filter((s) => typeof s.w === "number" && s.w > 0 && s.r > 0);
const best = (list, score) => list.reduce((a, b) => (a && score(a) >= score(b) ? a : b), null);

// Epley. Not shown above 12 reps, where it stops being meaningful.
export const oneRepMax = (s) => (s.r === 1 ? s.w : s.w * (1 + s.r / 30));

// --- Records ----------------------------------------------------------------

// Records this entry set, compared with everything logged before it. The first
// time a lift is logged there is nothing to beat, so nothing is claimed.
export function recordsFor(entry, history) {
  const before = history.filter((h) => h.id !== entry.id && h.date < entry.date);
  const out = [];
  (entry.exercises || []).forEach((e) => {
    const now = (setsOf([entry], e.id)[0] || { sets: [] }).sets;
    const past = setsOf(before, e.id).flatMap((x) => x.sets);
    if (!now.length || !past.length) return;
    const a = weighted(now);
    const b = weighted(past);
    if (a.length && b.length) {
      const top = best(a, (s) => s.w);
      if (top.w > Math.max(...b.map((s) => s.w))) out.push({ id: e.id, name: e.name, kind: "Heaviest", w: top.w, r: top.r });
      const more = a.filter((s) => {
        const same = b.filter((x) => x.w === s.w);
        return same.length && s.r > Math.max(...same.map((x) => x.r));
      });
      if (more.length) {
        const m = best(more, (s) => s.w * 1000 + s.r);
        out.push({ id: e.id, name: e.name, kind: "Most reps", w: m.w, r: m.r });
      }
    }
    const vols = before.flatMap((h) => (h.exercises || []).filter((x) => x.id === e.id && x.volume > 0)).map((x) => x.volume);
    if (e.volume > 0 && vols.length && e.volume > Math.max(...vols)) {
      out.push({ id: e.id, name: e.name, kind: "Most volume", volume: e.volume });
    }
  });
  return out;
}

export function allTimeRecords(history, id) {
  const all = setsOf(history, id).flatMap((x) => x.sets.map((s) => ({ ...s, date: x.session.date })));
  const w = weighted(all);
  const vols = history.flatMap((h) =>
    (h.exercises || []).filter((x) => x.id === id && x.volume > 0).map((x) => ({ volume: x.volume, date: h.date }))
  );
  return {
    heaviest: best(w, (s) => s.w * 1000 + s.r),
    reps: best(all.filter((s) => s.r), (s) => s.r),
    volume: best(vols, (v) => v.volume),
  };
}

// --- Chart metrics ----------------------------------------------------------

export const METRICS = [
  { id: "heaviest", label: "Heaviest" },
  { id: "best", label: "Best set" },
  { id: "reps", label: "Reps at" },
  { id: "volume", label: "Volume" },
  { id: "e1rm", label: "Est. 1RM" },
];

export function metricsFor(history, id) {
  const sets = setsOf(history, id).flatMap((x) => x.sets);
  const w = weighted(sets);
  const hasVolume = history.some((h) => (h.exercises || []).some((e) => e.id === id && e.volume > 0));
  if (!w.length) return hasVolume ? ["volume"] : ["count"];
  return ["heaviest", "best", "reps", ...(hasVolume ? ["volume"] : []), ...(w.some((s) => s.r <= 12) ? ["e1rm"] : [])];
}

export const weightsOf = (history, id) =>
  [...new Set(weighted(setsOf(history, id).flatMap((x) => x.sets)).map((s) => s.w))].sort((a, b) => b - a);

// Points oldest → newest: { value, set, session }
export function series(history, id, metric, atWeight) {
  const points = [];
  history.forEach((h) => {
    const sets = (setsOf([h], id)[0] || { sets: [] }).sets;
    const w = weighted(sets);
    const entry = (h.exercises || []).find((e) => e.id === id);
    let p = null;
    if (metric === "volume") p = entry && entry.volume > 0 ? { value: entry.volume } : null;
    else if (metric === "count") {
      const s = best(sets.filter((x) => x.r), (x) => x.r);
      p = s && { value: s.r, set: s };
    } else if (metric === "heaviest") {
      const s = best(w, (x) => x.w * 1000 + x.r);
      p = s ? { value: s.w, set: s } : entry && entry.topWeight > 0 ? { value: entry.topWeight } : null;
    } else if (metric === "best") {
      const s = best(w, (x) => x.w * x.r);
      p = s && { value: s.w * s.r, set: s };
    } else if (metric === "reps") {
      const s = best(w.filter((x) => x.w === atWeight), (x) => x.r);
      p = s && { value: s.r, set: s };
    } else if (metric === "e1rm") {
      const s = best(w.filter((x) => x.r <= 12), oneRepMax);
      p = s && { value: oneRepMax(s), set: s };
    }
    if (p) points.push({ ...p, session: h });
  });
  return points.reverse();
}

// --- Plan progress ----------------------------------------------------------

const DAY = 86400000;

// Training days in each of the last `n` calendar weeks (Monday start), oldest first.
export function weeklyDays(history, n = 8, now = new Date()) {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return Array.from({ length: n }, (_, k) => {
    const from = new Date(monday);
    from.setDate(monday.getDate() - (n - 1 - k) * 7);
    const to = new Date(from);
    to.setDate(from.getDate() + 7);
    const days = new Set(
      history.map((h) => new Date(h.date)).filter((d) => d >= from && d < to).map((d) => d.toDateString())
    );
    return { from, days: days.size };
  });
}

export const since = (history, weeks) =>
  weeks ? history.filter((h) => Date.now() - new Date(h.date) <= weeks * 7 * DAY) : history;

// Days already done in the plan's current week: { day1: entry }. Once the plan is
// over there is no current week, so only today's workouts count.
export function doneThisWeek(program, runSessions, planDone) {
  const n = runSessions.length % Object.keys(program.days).length;
  const today = new Date().toDateString();
  const recent = planDone
    ? runSessions.filter((h) => new Date(h.date).toDateString() === today)
    : runSessions.slice(0, n);
  const out = {};
  recent.forEach((h) => {
    if (!out[h.dayId]) out[h.dayId] = h;
  });
  return out;
}
