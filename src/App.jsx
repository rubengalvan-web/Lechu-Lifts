import React, { useState, useEffect, useCallback } from "react";
import { Check, Dumbbell, ChevronRight, RotateCcw, Loader2, ChevronDown, Plus, Trash2 } from "lucide-react";
import {
  PROGRAMS,
  DEFAULT_PROGRAM_ID,
  getProgram,
  sessionsFor,
  weekInfo,
  startingWeight,
  earnedMore,
  nextDay,
  COLORS,
  exercisesFor,
  titleSuffix,
  restFor,
  restLabel,
  nextUp,
} from "./data/program.js";
import RestBar, { fmtClock } from "./components/RestBar.jsx";
import { storage } from "./lib/storage.js";
import { listProfiles, saveProfiles, getCurrentProfileId, setCurrentProfileId, makeProfileId } from "./lib/profiles.js";
import ProgramPicker from "./components/ProgramPicker.jsx";
import { WeekBanner, WarmupList, ProgramNotes } from "./components/ProgramGuide.jsx";
import ProgressView from "./components/ProgressView.jsx";
import { getSheetsConfig, isConfigured, buildPayload, enqueue, flushQueue } from "./lib/sheets.js";

// All per-profile data (active sessions, history) lives under a key scoped
// to that profile's id, so switching profiles switches which slice of
// localStorage the app reads/writes without touching anyone else's data.
function scopedKey(profileId, key) {
  return `p:${profileId}:${key}`;
}

// The original program keeps its pre-programs keys ("active-session:day1"), so
// weights saved before programs existed are still there. Others add their id.
function dayKey(kind, programId, dayId) {
  return programId === DEFAULT_PROGRAM_ID ? `${kind}:${dayId}` : `${kind}:${programId}:${dayId}`;
}

// Which day tab to open on.
function openingDay(program, history) {
  return program.coach ? nextDay(program, history) : "day1";
}

function emptySets(count) {
  return Array.from({ length: count }, () => ({ weight: "", reps: "", done: false }));
}

function emptyExercises(program, dayId) {
  const out = {};
  program.days[dayId].exercises.forEach((ex) => {
    out[ex.id] = emptySets(ex.sets);
  });
  return out;
}

// Keeps whatever weight/reps were last typed in, just unchecks the "done"
// boxes — so next time this day comes up, last session's numbers are still
// sitting there as a reminder instead of blank fields.
function carryOverValues(exercisesObj, program, dayId) {
  const base = emptyExercises(program, dayId);
  const out = {};
  Object.keys(base).forEach((exId) => {
    const savedSets = exercisesObj[exId];
    out[exId] = savedSets ? savedSets.map((s) => ({ ...s, done: false })) : base[exId];
  });
  return out;
}

// Defensive merge for exercises the program picked up after a session was
// already saved (e.g. a new exercise added to program.js) — fills in empty
// defaults for anything missing from the stored session.
function mergeWithDefaults(stored, program, dayId) {
  const base = emptyExercises(program, dayId);
  if (!stored) return base;
  return { ...base, ...stored };
}

function todayLabel() {
  const d = new Date();
  return d
    .toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })
    .toUpperCase();
}

export default function App() {
  // --- Profiles ---
  const [profiles, setProfiles] = useState([]);
  const [currentProfileId, setCurrentProfileIdState] = useState(null);
  const [profilesLoading, setProfilesLoading] = useState(true);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");

  // --- View / logging state ---
  const [view, setView] = useState("log"); // "log" | "progress"
  const [programId, setProgramId] = useState(null); // null until the profile's choice is loaded
  const program = getProgram(programId);
  const [selectedDay, setSelectedDay] = useState("day1");
  const [exercises, setExercises] = useState(() => emptyExercises(program, "day1"));
  const [warmupDone, setWarmupDone] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState([]);
  const [stampVisible, setStampVisible] = useState(false);
  const [error, setError] = useState(null);
  const [syncNote, setSyncNote] = useState("");
  const [mode, setMode] = useState("full"); // "full" | "short"

  // --- Timers ---
  const [sessionStart, setSessionStart] = useState(null); // ms timestamp of first checked set
  const [rest, setRest] = useState(null); // { endsAt, next, buzzed }
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!sessionStart && !rest) return undefined;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [sessionStart, rest]);

  // Buzz once when rest is up (Android; iPhones ignore vibrate), then clear
  // the GO bar a few seconds later.
  useEffect(() => {
    if (!rest) return;
    if (!rest.buzzed && now >= rest.endsAt) {
      if (navigator.vibrate) navigator.vibrate(300);
      setRest((r) => (r ? { ...r, buzzed: true } : r));
    }
    if (now - rest.endsAt > 6000) setRest(null);
  }, [now, rest]);

  const currentProfile = profiles.find((p) => p.id === currentProfileId) || null;

  // Load profile list + whichever profile was last active, once on mount.
  useEffect(() => {
    (async () => {
      const list = await listProfiles();
      const curId = await getCurrentProfileId();
      setProfiles(list);
      if (list.length > 0) {
        const stillExists = list.some((p) => p.id === curId);
        const resolved = stillExists ? curId : list[0].id;
        setCurrentProfileIdState(resolved);
        if (!stillExists) await setCurrentProfileId(resolved);
      }
      setProfilesLoading(false);
    })();
  }, []);

  // Retry any queued Google Sheets rows on open and whenever we come back online.
  useEffect(() => {
    const run = async () => {
      try {
        const cfg = await getSheetsConfig();
        if (isConfigured(cfg)) await flushQueue();
      } catch {
        /* sync is best-effort */
      }
    };
    run();
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, []);

  async function createProfile(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const id = makeProfileId();
    const next = [...profiles, { id, name: trimmed }];
    setProfiles(next);
    await saveProfiles(next);
    await setCurrentProfileId(id);
    setProgramId(null);
    setCurrentProfileIdState(id);
    setNewProfileName("");
    setProfileMenuOpen(false);
    setSelectedDay("day1");
    setView("log");
  }

  async function switchProfile(id) {
    if (id === currentProfileId) {
      setProfileMenuOpen(false);
      return;
    }
    setProgramId(null);
    setCurrentProfileIdState(id);
    await setCurrentProfileId(id);
    setProfileMenuOpen(false);
    setSelectedDay("day1");
    setView("log");
  }

  async function deleteProfile(id) {
    if (profiles.length <= 1) return; // always keep at least one profile
    const next = profiles.filter((p) => p.id !== id);
    setProfiles(next);
    await saveProfiles(next);
    await storage.delete(scopedKey(id, "history"));
    for (const p of PROGRAMS) {
      for (const dayId of Object.keys(p.days)) {
        for (const kind of ["active-session", "session-start", "warmup"]) {
          await storage.delete(scopedKey(id, dayKey(kind, p.id, dayId)));
        }
      }
    }
    await storage.delete(scopedKey(id, "plan-mode"));
    await storage.delete(scopedKey(id, "program"));
    if (currentProfileId === id) {
      const fallback = next[0].id;
      setProgramId(null);
      setCurrentProfileIdState(fallback);
      await setCurrentProfileId(fallback);
    }
  }

  // Load this profile's history, program and Full/Short preference once we know who's active.
  useEffect(() => {
    if (!currentProfileId) return;
    (async () => {
      let loaded = [];
      try {
        const res = await storage.get(scopedKey(currentProfileId, "history"));
        loaded = res ? JSON.parse(res.value) : [];
      } catch {
        loaded = [];
      }
      setHistory(loaded);
      try {
        const m = await storage.get(scopedKey(currentProfileId, "plan-mode"));
        setMode(m && m.value === "short" ? "short" : "full");
      } catch {
        setMode("full");
      }
      let chosen = null;
      try {
        chosen = await storage.get(scopedKey(currentProfileId, "program"));
      } catch {
        /* fall back to the original program */
      }
      const p = getProgram(chosen ? chosen.value : DEFAULT_PROGRAM_ID);
      setSelectedDay(openingDay(p, loaded));
      setProgramId(p.id);
    })();
  }, [currentProfileId]);

  // Switching never touches saved data: each program has its own weights,
  // in-progress sessions and history, waiting when you come back.
  async function changeProgram(id) {
    if (id === programId) return;
    setLoading(true);
    setSelectedDay(openingDay(getProgram(id), history));
    setProgramId(id);
    if (currentProfileId) await storage.set(scopedKey(currentProfileId, "program"), id);
  }

  async function changeMode(next) {
    setMode(next);
    if (currentProfileId) await storage.set(scopedKey(currentProfileId, "plan-mode"), next);
  }

  // Load active session whenever day, program or profile changes.
  useEffect(() => {
    if (!currentProfileId || !programId) return;
    let cancelled = false;
    setLoading(true);
    setRest(null);
    (async () => {
      try {
        const res = await storage.get(scopedKey(currentProfileId, dayKey("active-session", programId, selectedDay)));
        const started = await storage.get(scopedKey(currentProfileId, dayKey("session-start", programId, selectedDay)));
        const warm = await storage.get(scopedKey(currentProfileId, dayKey("warmup", programId, selectedDay)));
        if (!cancelled) {
          setExercises(mergeWithDefaults(res ? JSON.parse(res.value) : null, program, selectedDay));
          setWarmupDone(warm ? JSON.parse(warm.value) : []);
          setSessionStart(started ? Number(started.value) : null);
        }
      } catch {
        if (!cancelled) setExercises(emptyExercises(program, selectedDay));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedDay, currentProfileId, programId]);

  const persist = useCallback(
    async (dayId, data) => {
      if (!currentProfileId) return;
      setSaving(true);
      try {
        await storage.set(scopedKey(currentProfileId, dayKey("active-session", programId, dayId)), JSON.stringify(data));
      } catch {
        setError("Couldn't save — check your browser storage.");
      } finally {
        setSaving(false);
      }
    },
    [currentProfileId, programId]
  );

  function updateSet(exId, idx, field, value) {
    setExercises((prev) => {
      const next = { ...prev, [exId]: prev[exId].map((s, i) => (i === idx ? { ...s, [field]: value } : s)) };
      persist(selectedDay, next);
      return next;
    });
  }

  function startClock() {
    if (sessionStart) return;
    const t = Date.now();
    setSessionStart(t);
    storage.set(scopedKey(currentProfileId, dayKey("session-start", programId, selectedDay)), String(t));
  }

  function toggleWarmup(i) {
    startClock();
    const next = warmup.map((_, k) => (k === i ? !warmupDone[k] : Boolean(warmupDone[k])));
    setWarmupDone(next);
    storage.set(scopedKey(currentProfileId, dayKey("warmup", programId, selectedDay)), JSON.stringify(next));
  }

  // Starts the session clock on the first checked set (if the warm-up didn't
  // already), and the rest countdown for the exercise that was just finished.
  function onSetDone(exId, idx) {
    startClock();
    const ex = visible.find((e) => e.id === exId);
    if (!ex) return;
    const seconds = restFor(ex, visible);
    if (seconds === null) return; // fillers happen during other rests
    const nx = nextUp(ex, idx, visible);
    setNow(Date.now());
    setRest({ endsAt: Date.now() + seconds * 1000, next: nx ? nx.name : "Log workout", buzzed: false });
  }

  async function clearSessionClock() {
    setSessionStart(null);
    setRest(null);
    setWarmupDone([]);
    await storage.delete(scopedKey(currentProfileId, dayKey("session-start", programId, selectedDay)));
    await storage.delete(scopedKey(currentProfileId, dayKey("warmup", programId, selectedDay)));
  }

  function toggleDone(exId, idx) {
    const wasDone = Boolean((exercises[exId] || [])[idx]?.done);
    if (!wasDone) onSetDone(exId, idx);
    setExercises((prev) => {
      const next = {
        ...prev,
        [exId]: prev[exId].map((s, i) => (i === idx ? { ...s, done: !s.done } : s)),
      };
      persist(selectedDay, next);
      return next;
    });
  }

  // Only the exercises (and set counts) for the current Full/Short mode count.
  const programHistory = sessionsFor(history, program.id);
  const week = weekInfo(program, programHistory.length);
  const warmup = program.warmup ? [...program.warmup, ...(program.days[selectedDay].warmup || [])] : [];
  const visible = exercisesFor(program, selectedDay, mode, week && week.maxSets);
  const setsFor = (ex) => (exercises[ex.id] || emptySets(ex.sets)).slice(0, ex.sets);
  const allSets = visible.flatMap(setsFor);
  const doneCount = allSets.filter((s) => s.done).length;
  const totalCount = allSets.length;
  const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

  async function completeWorkout() {
    const day = program.days[selectedDay];

    // Per-exercise breakdown so the Progress view can chart trends per lift,
    // not just a single total-volume number for the whole session.
    const exerciseBreakdown = visible.map((ex) => {
      const sets = setsFor(ex);
      const completed = sets.filter((s) => s.done);
      const volume = ex.carry ? 0 : completed.reduce((sum, s) => {
        const w = parseFloat(s.weight) || 0;
        const r = parseFloat(s.reps) || 0;
        return sum + w * r;
      }, 0);
      const topWeight = completed.reduce((max, s) => Math.max(max, parseFloat(s.weight) || 0), 0);
      return {
        id: ex.id,
        name: ex.name,
        setsCompleted: completed.length,
        volume: Math.round(volume),
        topWeight,
      };
    });

    const volume = exerciseBreakdown.reduce((sum, e) => sum + e.volume, 0);

    // Every completed set, kept in history so it can be sent to Google Sheets
    // (one row per set) and shown back later.
    const loggedSets = [];
    visible.forEach((ex) => {
      setsFor(ex).forEach((s, i) => {
        if (!s.done) return;
        const w = ex.repsOnly || ex.timed ? NaN : parseFloat(s.weight);
        const r = parseFloat(s.reps);
        loggedSets.push({
          exerciseId: ex.id,
          exercise: ex.name,
          setNumber: i + 1,
          weight: Number.isFinite(w) ? w : "",
          reps: ex.timed ? s.reps : Number.isFinite(r) ? r : "",
          volume: ex.timed || ex.repsOnly || ex.carry ? 0 : Math.round((Number.isFinite(w) ? w : 0) * (Number.isFinite(r) ? r : 0)),
        });
      });
    });

    const summary = {
      id: makeProfileId(),
      date: new Date().toISOString(),
      programId: program.id,
      programName: program.name,
      week: week ? week.number : null,
      dayId: selectedDay,
      dayLabel: day.label,
      dayTitle: day.title,
      setsCompleted: doneCount,
      totalSets: totalCount,
      volume: Math.round(volume),
      exercises: exerciseBreakdown,
      sets: loggedSets,
      mode,
      durationMin: sessionStart ? Math.round((Date.now() - sessionStart) / 60000) : null,
    };
    clearSessionClock();

    const nextHistory = [summary, ...history].slice(0, 200);
    setHistory(nextHistory);
    setStampVisible(true);

    // Carry weight/reps forward into the next session for this day (just
    // clear the checkmarks) instead of wiping the fields blank, so the
    // numbers from today are still there next time as a reminder.
    const carried = carryOverValues(exercises, program, selectedDay);
    setExercises(carried);

    try {
      await storage.set(scopedKey(currentProfileId, "history"), JSON.stringify(nextHistory));
      await storage.set(scopedKey(currentProfileId, dayKey("active-session", programId, selectedDay)), JSON.stringify(carried));
    } catch {
      setError("Saved locally, but couldn't sync to storage.");
    }

    setTimeout(() => setStampVisible(false), 1600);

    // Best-effort push to Google Sheets (queued + retried if offline).
    try {
      const cfg = await getSheetsConfig();
      if (isConfigured(cfg)) {
        await enqueue(buildPayload(currentProfile ? currentProfile.name : "Unknown", summary));
        const r = await flushQueue();
        setSyncNote(r.remaining === 0 ? "Synced to Google Sheets ✓" : "Saved — Sheets sync queued, will retry.");
        setTimeout(() => setSyncNote(""), 4000);
      }
    } catch {
      setSyncNote("Saved — Sheets sync queued, will retry.");
    }
  }

  function resetDay() {
    const fresh = emptyExercises(program, selectedDay);
    setExercises(fresh);
    persist(selectedDay, fresh);
    clearSessionClock();
  }

  const elapsedSec = sessionStart ? (now - sessionStart) / 1000 : 0;
  const overTarget = elapsedSec > program.targetMinutes * 60;

  const day = program.days[selectedDay];

  const sharedStyle = `
    .stencil { font-family: 'Bebas Neue', 'IBM Plex Mono', sans-serif; letter-spacing: 0.04em; }
    .ruled-row { border-bottom: 1px dashed ${COLORS.line}; }
    .stamp-enter { animation: stampSlam 0.45s cubic-bezier(.2,1.4,.4,1) forwards; }
    @keyframes stampSlam {
      0% { transform: scale(2.4) rotate(-18deg); opacity: 0; }
      60% { transform: scale(0.92) rotate(-8deg); opacity: 1; }
      100% { transform: scale(1) rotate(-8deg); opacity: 1; }
    }
    input[type=text]:focus, input[type=number]:focus { outline: 2px solid ${COLORS.olive}; outline-offset: 1px; }
    .checkbox-btn:focus-visible { outline: 2px solid ${COLORS.olive}; outline-offset: 2px; }
  `;

  // --- Onboarding: no profiles yet, ask who's logging ---
  if (!profilesLoading && profiles.length === 0) {
    return (
      <div
        className="min-h-screen w-full flex justify-center items-center px-3 py-6 safe-top"
        style={{ background: COLORS.paperDark, fontFamily: "'IBM Plex Mono', monospace", color: COLORS.ink }}
      >
        <style>{sharedStyle}</style>
        <div className="w-full max-w-md p-6" style={{ background: COLORS.paper, border: `1px solid ${COLORS.line}` }}>
          <h1 className="stencil text-5xl mb-1">MACETA</h1>
          <p className="text-sm mb-4" style={{ color: COLORS.inkFaint }}>
            Who's logging?
          </p>
          <input
            type="text"
            placeholder="Your name"
            value={newProfileName}
            onChange={(e) => setNewProfileName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && createProfile(newProfileName)}
            className="w-full text-base px-3 py-2 mb-3 bg-transparent"
            style={{ border: `1px solid ${COLORS.line}`, color: COLORS.ink }}
            autoFocus
          />
          <button
            onClick={() => createProfile(newProfileName)}
            className="w-full stencil text-xl py-2.5"
            style={{ background: COLORS.olive, color: COLORS.paper }}
          >
            START LOGGING
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen w-full flex justify-center px-3 py-6 safe-top"
      style={{
        background: COLORS.paperDark,
        fontFamily: "'IBM Plex Mono', monospace",
        color: COLORS.ink,
      }}
    >
      <style>{sharedStyle}</style>

      <div className="w-full max-w-md" style={{ background: COLORS.paper, border: `1px solid ${COLORS.line}` }}>
        {/* Header / cover */}
        <div className="px-5 pt-5 pb-4" style={{ borderBottom: `2px solid ${COLORS.ink}` }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Dumbbell size={18} color={COLORS.olive} />
              <span className="text-sm tracking-widest" style={{ color: COLORS.inkFaint }}>
                {todayLabel()}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {saving && <Loader2 size={14} className="animate-spin" color={COLORS.inkFaint} />}
              <div className="relative">
                <button
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  className="flex items-center gap-1 text-sm px-2 py-1"
                  style={{ border: `1px solid ${COLORS.line}`, color: COLORS.ink }}
                >
                  {currentProfile?.name || "…"} <ChevronDown size={12} />
                </button>
                {profileMenuOpen && (
                  <div
                    className="absolute right-0 mt-1 w-52 z-10"
                    style={{ background: COLORS.paper, border: `1px solid ${COLORS.line}` }}
                  >
                    {profiles.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between text-sm"
                        style={{
                          background: p.id === currentProfileId ? COLORS.paperDark : "transparent",
                          borderBottom: `1px dashed ${COLORS.line}`,
                        }}
                      >
                        <button
                          onClick={() => switchProfile(p.id)}
                          className="flex-1 text-left px-3 py-2 flex items-center gap-1.5"
                          style={{ color: COLORS.ink }}
                        >
                          {p.id === currentProfileId && <Check size={11} color={COLORS.olive} />}
                          {p.name}
                        </button>
                        {profiles.length > 1 && (
                          <button
                            onClick={() => deleteProfile(p.id)}
                            className="px-2 py-2"
                            aria-label={`Delete profile ${p.name}`}
                            style={{ color: COLORS.rust }}
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    ))}
                    <div className="px-2 py-2 flex gap-1">
                      <input
                        type="text"
                        placeholder="New profile"
                        value={newProfileName}
                        onChange={(e) => setNewProfileName(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && createProfile(newProfileName)}
                        className="flex-1 text-sm px-2 py-1 bg-transparent min-w-0"
                        style={{ border: `1px solid ${COLORS.line}`, color: COLORS.ink }}
                      />
                      <button
                        onClick={() => createProfile(newProfileName)}
                        className="text-sm px-2 shrink-0"
                        aria-label="Add profile"
                        style={{ border: `1px solid ${COLORS.line}`, color: COLORS.olive }}
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          <h1 className="stencil text-5xl leading-none mt-2" style={{ color: COLORS.ink }}>
            MACETA
          </h1>
          <p className="text-sm mt-1" style={{ color: COLORS.inkFaint }}>
            {program.tagline}
          </p>
          <ProgramPicker
            programs={PROGRAMS}
            current={program}
            history={history}
            colors={COLORS}
            onSelect={changeProgram}
          />
        </div>

        {/* Log / Progress toggle */}
        <div className="flex" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
          <button
            onClick={() => setView("log")}
            className="flex-1 py-2 stencil text-lg tracking-wide"
            style={{
              background: view === "log" ? COLORS.ink : "transparent",
              color: view === "log" ? COLORS.paper : COLORS.inkFaint,
              borderRight: `1px solid ${COLORS.line}`,
            }}
          >
            LOG
          </button>
          <button
            onClick={() => setView("progress")}
            className="flex-1 py-2 stencil text-lg tracking-wide"
            style={{
              background: view === "progress" ? COLORS.ink : "transparent",
              color: view === "progress" ? COLORS.paper : COLORS.inkFaint,
            }}
          >
            PROGRESS
          </button>
        </div>

        {view === "progress" ? (
          <ProgressView history={history} program={program} colors={COLORS} profile={currentProfile} />
        ) : (
          <>
            {/* Day tabs */}
            <div className="flex" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
              {Object.entries(program.days).map(([id, d], i, arr) => {
                const active = id === selectedDay;
                return (
                  <button
                    key={id}
                    onClick={() => setSelectedDay(id)}
                    className="flex-1 py-3 text-center"
                    style={{
                      background: active ? COLORS.ink : "transparent",
                      color: active ? COLORS.paper : COLORS.inkFaint,
                      borderRight: i !== arr.length - 1 ? `1px solid ${COLORS.line}` : "none",
                    }}
                  >
                    <div className="stencil text-xl leading-none">
                      {d.label}
                      {program.coach && id === nextDay(program, history) && " · NEXT"}
                    </div>
                    <div className="text-[11px] mt-0.5 tracking-wide">{d.title.toUpperCase()}</div>
                  </button>
                );
              })}
            </div>

            <WeekBanner week={week} colors={COLORS} />

            {/* Progress bar */}
            <div className="px-5 py-3 flex items-center gap-3" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
              <div className="flex-1 h-2" style={{ background: COLORS.paperDark }}>
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${pct}%`, background: COLORS.olive }}
                />
              </div>
              <span className="text-sm tabular-nums" style={{ color: COLORS.inkFaint }}>
                {doneCount}/{totalCount} SETS
              </span>
              <div className="flex shrink-0" style={{ border: `1px solid ${COLORS.line}` }}>
                {["full", "short"].map((m) => (
                  <button
                    key={m}
                    onClick={() => changeMode(m)}
                    className="text-[11px] px-2 py-1 tracking-wider"
                    aria-pressed={mode === m}
                    style={{
                      background: mode === m ? COLORS.ink : "transparent",
                      color: mode === m ? COLORS.paper : COLORS.inkFaint,
                    }}
                  >
                    {m.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Session clock */}
            <div
              className="px-5 py-2 flex items-center justify-between gap-3 text-xs tracking-wider"
              style={{ borderBottom: `1px solid ${COLORS.line}`, color: COLORS.inkFaint }}
            >
              <span>SESSION</span>
              {sessionStart ? (
                <span className="tabular-nums" style={{ color: overTarget ? COLORS.rust : COLORS.ink }}>
                  {fmtClock(elapsedSec)} / {program.targetMinutes}:00
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  {warmup.length > 0 ? `target ${program.targetMinutes} min` : `starts at your first set · target ${program.targetMinutes} min`}
                  {warmup.length > 0 && (
                    <button
                      onClick={startClock}
                      className="px-2 py-1"
                      style={{ border: `1px solid ${COLORS.olive}`, color: COLORS.olive }}
                    >
                      START
                    </button>
                  )}
                </span>
              )}
            </div>

            {/* What Full vs Short means for this day */}
            <div
              className="px-5 py-2 text-xs"
              style={{ borderBottom: `1px solid ${COLORS.line}`, color: COLORS.inkFaint }}
            >
              {mode === "full" ? (
                <>
                  <span style={{ color: COLORS.ink }}>FULL plan</span> · {program.fullNote}
                </>
              ) : (
                <>
                  <span style={{ color: COLORS.ink }}>SHORT plan</span> · {program.shortTime}. Skips{" "}
                  {day.exercises
                    .filter((e) => e.short === false)
                    .map((e) => e.name.split(" (")[0])
                    .join(", ") || "nothing"}
                  {day.exercises.some((e) => e.shortSets)
                    ? `; fewer sets of ${day.exercises
                        .filter((e) => e.shortSets)
                        .map((e) => e.name.split(" (")[0])
                        .join(", ")}`
                    : ""}
                  . {program.shortKeeps}
                </>
              )}
            </div>

            <ProgramNotes key={program.id} notes={program.notes} colors={COLORS} />
            {!loading && <WarmupList items={warmup} done={warmupDone} onToggle={toggleWarmup} colors={COLORS} />}

            {/* Exercises */}
            <div className="px-5 py-2 relative">
              {loading ? (
                <div className="py-10 flex justify-center">
                  <Loader2 className="animate-spin" size={20} color={COLORS.inkFaint} />
                </div>
              ) : (
                visible.map((ex, exIdx) => {
                  const sets = setsFor(ex);
                  const exDone = sets.every((s) => s.done);
                  const suffix = titleSuffix(ex, visible);
                  const start = startingWeight(ex, history);
                  const earned = program.coach && !(week && week.maxSets) ? earnedMore(ex, programHistory) : null;
                  return (
                    <div key={ex.id} className="py-3 ruled-row">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <div className="text-base font-semibold" style={{ color: COLORS.ink }}>
                            {exIdx + 1}. {ex.name}
                            {suffix && (
                              <span className="font-normal text-sm" style={{ color: COLORS.olive }}>
                                {" "}
                                {suffix}
                              </span>
                            )}
                            {ex.tags && ex.tags.includes("vmo") && (
                              <span
                                className="ml-2 align-middle text-[10px] px-1 py-0.5 tracking-wider"
                                style={{ border: `1px solid ${COLORS.rust}`, color: COLORS.rust }}
                              >
                                VMO
                              </span>
                            )}
                          </div>
                          <div className="text-xs" style={{ color: COLORS.inkFaint }}>
                            {ex.note} · target {ex.reps}
                            {restLabel(ex, visible) && ` · ${restLabel(ex, visible)}`}
                          </div>
                          {start && (
                            <div className="text-xs mt-0.5" style={{ color: COLORS.olive }}>
                              Start around {start.start} lb · {start.name} best lately: {start.best} lb
                            </div>
                          )}
                          {earned && (
                            <div className="text-xs mt-0.5 font-semibold" style={{ color: COLORS.olive }}>
                              ↑ All sets hit {earned.reps} at {earned.from} lb. Pain-free? Go up 5 lb.
                            </div>
                          )}
                          {ex.swap && (
                            <div className="text-xs mt-0.5" style={{ color: COLORS.steel }}>
                              Swap · {ex.swap}
                            </div>
                          )}
                        </div>
                        {exDone && <Check size={16} color={COLORS.olive} />}
                      </div>

                      <div className="space-y-1.5">
                        {sets.map((s, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <button
                              className="checkbox-btn shrink-0 flex items-center justify-center"
                              aria-label={`Mark set ${idx + 1} of ${ex.name} done`}
                              onClick={() => toggleDone(ex.id, idx)}
                              style={{
                                width: 22,
                                height: 22,
                                border: `1.5px solid ${s.done ? COLORS.olive : COLORS.line}`,
                                background: s.done ? COLORS.olive : "transparent",
                              }}
                            >
                              {s.done && <Check size={14} color={COLORS.paper} />}
                            </button>
                            <span className="text-xs w-10" style={{ color: COLORS.inkFaint }}>
                              SET {idx + 1}
                            </span>
                            {ex.repsOnly ? (
                              <input
                                type="number"
                                inputMode="numeric"
                                placeholder={`${ex.reps} reps`}
                                value={s.reps}
                                onChange={(e) => updateSet(ex.id, idx, "reps", e.target.value)}
                                className="w-40 text-base px-1.5 py-1 bg-transparent"
                                style={{ border: `1px solid ${COLORS.line}`, color: COLORS.ink }}
                              />
                            ) : !ex.timed ? (
                              <>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  placeholder="lb"
                                  value={s.weight}
                                  onChange={(e) => updateSet(ex.id, idx, "weight", e.target.value)}
                                  className="w-16 text-base px-1.5 py-1 bg-transparent"
                                  style={{ border: `1px solid ${COLORS.line}`, color: COLORS.ink }}
                                />
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  placeholder={ex.reps}
                                  value={s.reps}
                                  onChange={(e) => updateSet(ex.id, idx, "reps", e.target.value)}
                                  className="w-32 text-base px-1.5 py-1 bg-transparent"
                                  style={{ border: `1px solid ${COLORS.line}`, color: COLORS.ink }}
                                />
                              </>
                            ) : (
                              <input
                                type="text"
                                placeholder={ex.reps}
                                value={s.reps}
                                onChange={(e) => updateSet(ex.id, idx, "reps", e.target.value)}
                                className="w-40 text-base px-1.5 py-1 bg-transparent"
                                style={{ border: `1px solid ${COLORS.line}`, color: COLORS.ink }}
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}

              {!loading && day.cooldown && (
                <div className="py-3 text-xs" style={{ color: COLORS.inkFaint }}>
                  <span className="stencil text-base mr-2" style={{ color: COLORS.ink }}>
                    COOL-DOWN
                  </span>
                  {day.cooldown}
                </div>
              )}

              {stampVisible && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div
                    className="stamp-enter stencil px-6 py-2 text-4xl"
                    style={{
                      color: COLORS.rust,
                      border: `4px double ${COLORS.rust}`,
                      transform: "rotate(-8deg)",
                      background: "rgba(237,232,220,0.9)",
                    }}
                  >
                    COMPLETE
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div className="px-5 pb-2 text-xs" style={{ color: COLORS.rust }}>
                {error}
              </div>
            )}
            {syncNote && (
              <div className="px-5 pb-2 text-xs" style={{ color: COLORS.olive }}>
                {syncNote}
              </div>
            )}

            {/* Actions */}
            <div className="px-5 py-4 flex items-center gap-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
              <button
                onClick={resetDay}
                className="flex items-center gap-1.5 text-sm px-3 py-2"
                style={{ color: COLORS.inkFaint, border: `1px solid ${COLORS.line}` }}
              >
                <RotateCcw size={12} /> RESET
              </button>
              <button
                onClick={completeWorkout}
                disabled={doneCount === 0}
                className="flex-1 stencil text-xl py-2.5 flex items-center justify-center gap-2"
                style={{
                  background: doneCount === 0 ? COLORS.line : COLORS.olive,
                  color: COLORS.paper,
                  opacity: doneCount === 0 ? 0.6 : 1,
                }}
              >
                LOG WORKOUT <ChevronRight size={16} />
              </button>
            </div>
            {rest && <div style={{ height: 104 }} aria-hidden="true" />}
            <RestBar rest={rest} now={now} colors={COLORS} onSkip={() => setRest(null)} />
          </>
        )}
      </div>
    </div>
  );
}
