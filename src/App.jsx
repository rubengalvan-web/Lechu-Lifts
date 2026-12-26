import React, { useCallback, useEffect, useRef, useState } from "react";
import { CalendarDays, BarChart3, Dumbbell } from "lucide-react";
import { DEFAULT_PROGRAM_ID, PROGRAMS, getProgram, nextDay, sessionsFor, weekInfo } from "./data/program.js";
import { variant } from "./data/exerciseInfo.js";
import { storage } from "./lib/storage.js";
import { getCurrentProfileId, listProfiles, makeProfileId, saveProfiles, setCurrentProfileId } from "./lib/profiles.js";
import { buildPayload, enqueue, flushQueue, getSheetsConfig, isConfigured } from "./lib/sheets.js";
import * as S from "./lib/session.js";
import { doneThisWeek } from "./lib/stats.js";
import { useKeyboardHeight } from "./lib/device.js";
import { dayName } from "./lib/format.js";
import Today from "./components/Today.jsx";
import ActiveWorkout from "./components/ActiveWorkout.jsx";
import Summary from "./components/Summary.jsx";
import ProgressView from "./components/ProgressView.jsx";
import Settings from "./components/Settings.jsx";
import ProgramGuide from "./components/ProgramGuide.jsx";
import { ExerciseSheet, HistorySheet, OverviewSheet, SwapSheet } from "./components/Panels.jsx";
import { Confirm } from "./components/ui.jsx";

// Everything saved per person lives under "p:<profile id>:<key>".
//   history, program, plan-mode    same keys and format as before 2.0
//   active                         the one open workout (see lib/session.js)
//   prefs, run-start               settings; when each program was last restarted
//   active-session:*, session-start:*   pre-2.0 leftovers, read once, never changed
const KEYS = { history: "history", programId: "program", mode: "plan-mode", active: "active", prefs: "prefs", runStart: "run-start" };
const PLAIN = new Set(["programId", "mode"]); // stored as bare strings
const PREFS = { units: "lb", autoRest: true, sound: true, haptics: true, awake: true, images: true };
const scoped = (id, key) => `p:${id}:${key}`;
const oldKey = (kind, programId, dayId) => (programId === DEFAULT_PROGRAM_ID ? `${kind}:${dayId}` : `${kind}:${programId}:${dayId}`);

async function read(id, key, fallback) {
  try {
    const res = await storage.get(scoped(id, key));
    return res ? JSON.parse(res.value) : fallback;
  } catch {
    return fallback;
  }
}

const runOf = (d, program) => {
  const start = d.runStart[program.id];
  return sessionsFor(d.history, program.id).filter((h) => !start || h.date >= start);
};

async function loadProfile(id) {
  const history = await read(id, "history", []);
  const chosen = await storage.get(scoped(id, "program"));
  const mode = await storage.get(scoped(id, "plan-mode"));
  const d = {
    id,
    history,
    programId: getProgram(chosen ? chosen.value : DEFAULT_PROGRAM_ID).id,
    mode: mode && mode.value === "short" ? "short" : "full",
    active: await read(id, "active", null),
    prefs: { ...PREFS, ...(await read(id, "prefs", {})) },
    runStart: await read(id, "run-start", {}),
    legacy: {},
  };

  // Weights typed into the old version, for lifts with no set history yet, and
  // a workout that was still running when the app updated.
  let running = null;
  for (const p of PROGRAMS) {
    for (const dayId of Object.keys(p.days)) {
      const stored = await read(id, oldKey("active-session", p.id, dayId), null);
      if (!stored) continue;
      Object.assign(d.legacy, stored);
      const started = Number((await storage.get(scoped(id, oldKey("session-start", p.id, dayId))))?.value);
      const recent = started && Date.now() - started < 12 * 3600000;
      if (recent && Object.values(stored).some((sets) => sets.some((s) => s.done)) && (!running || started > running.startedAt)) {
        running = { program: p, dayId, stored, startedAt: started };
      }
    }
  }
  if (d.active) d.active = S.normalize(d.active);
  else if (running && !history.some((h) => new Date(h.date).getTime() >= running.startedAt)) {
    d.active = S.fromLegacy({ ...running, mode: d.mode, week: weekInfo(running.program, runOf(d, running.program).length) });
  }
  return d;
}

export default function App() {
  const [profiles, setProfiles] = useState(null);
  const [data, setData] = useState(null); // the current person's data, all at once
  const [tab, setTab] = useState("today");
  const [open, setOpen] = useState(false); // is the workout screen showing?
  const [day, setDay] = useState(null); // day picked by hand; null = the suggested one
  const [viewing, setViewing] = useState(null); // { id, fresh } summary on screen
  const [sheet, setSheet] = useState(null);
  const [name, setName] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const [notice, setNotice] = useState("");

  // The ref is the truth; state only repaints. It lets two quick taps see each
  // other, and keeps every save complete.
  const ref = useRef(null);
  const unsaved = useRef(new Set());
  useKeyboardHeight();

  const flush = useCallback(async () => {
    const d = ref.current;
    if (!d) return true;
    let ok = true;
    for (const k of [...unsaved.current]) {
      const v = d[k];
      const key = scoped(d.id, KEYS[k]);
      try {
        if (v === null) await storage.delete(key);
        else await storage.set(key, PLAIN.has(k) ? v : JSON.stringify(v));
        unsaved.current.delete(k);
      } catch {
        ok = false;
      }
    }
    setSaveFailed(!ok);
    return ok;
  }, []);

  const commit = useCallback(
    (patch) => {
      ref.current = { ...ref.current, ...patch };
      Object.keys(patch).forEach((k) => unsaved.current.add(k));
      setData(ref.current);
      return flush();
    },
    [flush]
  );

  const update = useCallback(
    (fn) => {
      const now = ref.current.active;
      if (!now) return;
      const next = fn(now);
      if (next !== now) commit({ active: next });
    },
    [commit]
  );

  const show = useCallback(async (id) => {
    const d = await loadProfile(id);
    ref.current = d;
    unsaved.current.clear();
    setData(d);
    setDay(null);
  }, []);

  useEffect(() => {
    (async () => {
      const list = await listProfiles();
      const cur = await getCurrentProfileId();
      setProfiles(list);
      if (list.length) await show(list.some((p) => p.id === cur) ? cur : list[0].id);
    })();
  }, [show]);

  // Another tab changed something: take its version instead of overwriting it.
  useEffect(() => {
    const run = (e) => {
      if (ref.current && e.key && e.key.startsWith(`maceta:p:${ref.current.id}:`)) show(ref.current.id);
    };
    window.addEventListener("storage", run);
    return () => window.removeEventListener("storage", run);
  }, [show]);

  // Send anything still waiting for Google Sheets on open and when back online.
  useEffect(() => {
    const run = async () => {
      try {
        if (isConfigured(await getSheetsConfig())) await flushQueue();
      } catch {
        /* stays queued */
      }
    };
    run();
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  async function addProfile(raw) {
    const n = raw.trim();
    if (!n) return;
    const p = { id: makeProfileId(), name: n };
    const list = [...(profiles || []), p];
    setProfiles(list);
    await saveProfiles(list);
    setName("");
    await switchProfile(p.id);
  }

  async function switchProfile(id) {
    setSheet(null);
    setOpen(false);
    setViewing(null);
    setTab("today");
    await setCurrentProfileId(id);
    await show(id);
  }

  async function deleteProfile(id) {
    if (profiles.length <= 1) return;
    const list = profiles.filter((p) => p.id !== id);
    if (id === data.id) await switchProfile(list[0].id);
    setProfiles(list);
    await saveProfiles(list);
    for (const k of Object.values(KEYS)) await storage.delete(scoped(id, k));
    for (const p of PROGRAMS) {
      for (const d of Object.keys(p.days)) {
        for (const kind of ["active-session", "session-start", "warmup"]) await storage.delete(scoped(id, oldKey(kind, p.id, d)));
      }
    }
  }

  if (!profiles || (profiles.length && !data)) return <div className="app" aria-busy="true" />;

  if (!profiles.length) {
    return (
      <div className="app">
        <form
          className="scroll"
          style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}
          onSubmit={(e) => {
            e.preventDefault();
            addProfile(name);
          }}
        >
          <div className="row" style={{ gap: 10 }}>
            <span className="h h-word">Maceta</span>
            <Dumbbell size={30} strokeWidth={2.5} aria-hidden="true" />
          </div>
          <h1 className="h h-page">Who’s training?</h1>
          <input className="field text" aria-label="Your name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn" disabled={!name.trim()} style={{ opacity: name.trim() ? 1 : 0.5 }}>
            Continue
          </button>
        </form>
      </div>
    );
  }

  const { history, active, prefs, mode } = data;
  const profile = profiles.find((p) => p.id === data.id) || profiles[0];
  const program = getProgram(data.programId);
  const run = runOf(data, program);
  const week = weekInfo(program, run.length);
  const suggested = active && active.programId === program.id ? active.dayId : nextDay(program, run);
  const shownDay = day && program.days[day] ? day : suggested;
  const viewed = viewing && history.find((h) => (h.id || h.date) === viewing.id);
  const close = () => setSheet(null);

  function start(dayId) {
    // One open workout at a time, however many times this is tapped.
    if (!ref.current.active) {
      commit({ active: S.createSession({ program, dayId, mode: program.singleMode ? "full" : mode, week }) });
    }
    setViewing(null);
    setOpen(true);
  }

  function resume() {
    if (!ref.current.active) return;
    if (active.programId !== program.id) commit({ programId: active.programId });
    setDay(null);
    setOpen(true);
  }

  async function finish() {
    const s = ref.current.active;
    if (!s) return;
    setSheet(null);
    const entry = S.toEntry(s);
    const already = ref.current.history.some((h) => h.id === entry.id);
    const saved = already || (await commit({ history: [entry, ...ref.current.history].slice(0, 500) }));
    if (!saved) return; // the open workout stays until history is safely stored
    commit({ active: null });
    setOpen(false);
    setDay(null);
    setViewing({ id: entry.id, fresh: true });
    try {
      if (!already && isConfigured(await getSheetsConfig())) {
        await enqueue(buildPayload(profile.name, entry));
        const r = await flushQueue();
        setNotice(r.remaining ? "Saved. Google Sheets will catch up when you're online." : "Saved and synced to Google Sheets.");
      }
    } catch {
      setNotice("Saved. Google Sheets will catch up later.");
    }
  }

  const askFinish = () => (S.firstOpen(ref.current.active) || S.counts(ref.current.active).skipped ? setSheet({ kind: "finish" }) : finish());

  const next = nextDay(program, run);
  let body;
  if (viewed) {
    const p = getProgram(viewed.programId);
    body = (
      <Summary
        entry={viewed}
        history={history}
        unit={prefs.units}
        fresh={viewing.fresh}
        nextUp={viewing.fresh ? `${dayName(next)}, ${program.days[next].title}` : null}
        onNotes={(notes) => commit({ history: ref.current.history.map((h) => (h === viewed || (h.id && h.id === viewed.id) ? { ...h, notes } : h)) })}
        onDone={() => {
          if (viewing.fresh) setTab("today");
          setViewing(null);
        }}
        onAgain={!viewing.fresh && !active && p.id === program.id ? () => start(viewed.dayId) : null}
      />
    );
  } else if (open && active) {
    body = (
      <ActiveWorkout
        session={active}
        update={update}
        history={history}
        legacy={data.legacy}
        prefs={prefs}
        onDismiss={() => setOpen(false)}
        onOverview={() => setSheet({ kind: "overview" })}
        onDetails={(ex) => setSheet({ kind: "exercise", ex })}
        onSwap={(ex) => setSheet({ kind: "swap", slot: ex.slot })}
        onHistory={(ex) => setSheet({ kind: "history", ex })}
        onFinish={askFinish}
      />
    );
  } else {
    body = (
      <>
        {tab === "today" ? (
          <Today
            program={program}
            week={week}
            day={shownDay}
            onDay={setDay}
            mode={mode}
            onMode={(m) => commit({ mode: m })}
            active={active}
            doneDays={doneThisWeek(program, run, week && week.done)}
            profile={profile}
            images={prefs.images}
            onAvatar={() => setSheet({ kind: "settings" })}
            onExercise={(ex) => setSheet({ kind: "exercise", ex })}
            onTips={() => setSheet({ kind: "tips" })}
            onStart={start}
            onResume={resume}
            onSummary={(h) => setViewing({ id: h.id || h.date })}
          />
        ) : (
          <ProgressView history={history} program={program} week={week} run={run} unit={prefs.units} onOpen={(h) => setViewing({ id: h.id || h.date })} />
        )}
        <nav className="nav" aria-label="Main">
          <button aria-current={tab === "today" ? "page" : undefined} onClick={() => setTab("today")}>
            <span>
              <CalendarDays size={22} aria-hidden="true" /> Today
            </span>
          </button>
          <button aria-current={tab === "progress" ? "page" : undefined} onClick={() => setTab("progress")}>
            <span>
              <BarChart3 size={22} aria-hidden="true" /> Progress
            </span>
          </button>
        </nav>
      </>
    );
  }

  const inUse = (ex) => (active && open ? S.currentExercise(active, ex.id) : variant(ex));
  const planNow = active && open ? S.planFor(active) : program.days[shownDay].exercises;

  return (
    <div className="app">
      {saveFailed && (
        <div className="banner" role="alert">
          Not saved. This phone’s storage may be full.
          <button onClick={flush}>Try again</button>
        </div>
      )}
      {notice && (
        <p className="small strong" role="status" style={{ flex: "none", padding: "8px var(--page)", background: "var(--accent-soft)" }}>
          {notice}
        </p>
      )}
      {body}

      {sheet?.kind === "settings" && (
        <Settings
          profiles={profiles}
          profile={profile}
          program={program}
          week={week}
          history={history}
          prefs={prefs}
          mode={mode}
          onPrefs={(p) => commit({ prefs: { ...ref.current.prefs, ...p } })}
          onMode={(m) => commit({ mode: m })}
          onProfile={(id) => (id === profile.id ? close() : switchProfile(id))}
          onAddProfile={addProfile}
          onDeleteProfile={deleteProfile}
          onProgram={(id) => {
            commit({ programId: id });
            setDay(null);
            close();
          }}
          onRestart={() => {
            commit({ runStart: { ...ref.current.runStart, [program.id]: new Date().toISOString() } });
            setDay(null);
            close();
          }}
          onClose={close}
        />
      )}
      {sheet?.kind === "tips" && <ProgramGuide program={program} onClose={close} />}
      {sheet?.kind === "exercise" && (
        <ExerciseSheet
          planEx={sheet.ex}
          ex={inUse(sheet.ex)}
          plan={planNow}
          history={history}
          unit={prefs.units}
          images={prefs.images}
          onSwap={active && open ? () => setSheet({ kind: "swap", slot: sheet.ex.id }) : null}
          onClose={close}
        />
      )}
      {sheet?.kind === "history" && <HistorySheet ex={sheet.ex} history={history} unit={prefs.units} onClose={close} />}
      {sheet?.kind === "swap" && active && (
        <SwapSheet
          planEx={S.planFor(active).find((e) => e.id === sheet.slot)}
          current={active.slots[sheet.slot].variant}
          history={history}
          unit={prefs.units}
          images={prefs.images}
          onPick={(id) => {
            update((s) => S.swapTo(s, sheet.slot, id));
            close();
          }}
          onClose={close}
        />
      )}
      {sheet?.kind === "overview" && active && (
        <OverviewSheet
          session={active}
          onGo={(slot) => {
            update((s) => S.goTo(s, slot));
            close();
          }}
          onStep={(step) => {
            update((s) => S.goToStep(s, step));
            close();
          }}
          onSkip={(slot, skip) => update((s) => S.setSkipped(s, slot, skip))}
          onExit={() => {
            setOpen(false);
            close();
          }}
          onFinish={askFinish}
          onDiscard={() => setSheet({ kind: "discard" })}
          onClose={close}
        />
      )}
      {sheet?.kind === "finish" && active && (
        <Confirm
          title="Finish early?"
          text={`${S.counts(active).done} of ${S.counts(active).planned} sets are done. The rest will show as not finished.`}
          yes="Finish and save"
          no="Keep training"
          onYes={finish}
          onNo={close}
        />
      )}
      {sheet?.kind === "discard" && active && (
        <Confirm
          title="Discard workout?"
          text={`${S.counts(active).done} logged ${S.counts(active).done === 1 ? "set" : "sets"} will be deleted. This can't be undone.`}
          yes="Discard workout"
          no="Keep it"
          danger
          onYes={() => {
            commit({ active: null });
            setOpen(false);
            close();
          }}
          onNo={close}
        />
      )}
    </div>
  );
}
