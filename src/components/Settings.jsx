import React, { useState } from "react";
import { Check, Download, Plus, RotateCcw, Trash2, UserRound } from "lucide-react";
import { PROGRAMS, getProgram } from "../data/program.js";
import { canBeep, canStayAwake, canVibrate } from "../lib/device.js";
import { weekLabel } from "./Today.jsx";
import ProgramPicker from "./ProgramPicker.jsx";
import SheetsSync from "./SheetsSync.jsx";
import { Confirm, Sheet } from "./ui.jsx";

function csv(history) {
  const cell = (v) => (/[",\n]/.test(String(v ?? "")) ? `"${String(v).replace(/"/g, '""')}"` : v ?? "");
  const rows = history.map((h) => [
    new Date(h.date).toISOString(),
    getProgram(h.programId).name,
    h.dayLabel,
    h.dayTitle,
    h.setsCompleted,
    h.totalSets,
    h.volume,
    h.durationMin,
    h.notes,
  ]);
  return [["date", "program", "day", "title", "sets_completed", "total_sets", "volume_lb", "minutes", "notes"], ...rows]
    .map((r) => r.map(cell).join(","))
    .join("\n");
}

function download(history) {
  const url = URL.createObjectURL(new Blob([csv(history)], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `maceta-history-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function Toggle({ label, note, on, onChange }) {
  return (
    <button className="line" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span>
        {label}
        {note && (
          <span className="small" style={{ display: "block" }}>
            {note}
          </span>
        )}
      </span>
      <span className="switch" aria-hidden="true" />
    </button>
  );
}

function Choice({ label, value, options, onChange }) {
  return (
    <div className="line">
      <span>{label}</span>
      <div className="seg join" role="group" aria-label={label} style={{ minWidth: 160 }}>
        {options.map(([v, text]) => (
          <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

const Title = ({ children }) => (
  <h3 className="h h-item" style={{ margin: "26px 0 8px" }}>
    {children}
  </h3>
);

export default function Settings({ profiles, profile, program, week, history, prefs, mode, onPrefs, onMode, onProfile, onAddProfile, onDeleteProfile, onProgram, onRestart, onClose }) {
  const [name, setName] = useState("");
  const [ask, setAsk] = useState(null);
  const set = (k) => (v) => onPrefs({ [k]: v });

  return (
    <>
      <Sheet title={profile.name} label="Profile and settings" onClose={onClose}>
        {profiles.map((p) => (
          <div key={p.id} className="row rule">
            <button className="step" aria-pressed={p.id === profile.id} onClick={() => onProfile(p.id)}>
              <UserRound size={20} aria-hidden="true" />
              <span>{p.name}</span>
              {p.id === profile.id && <Check size={20} className="good" aria-label="in use" />}
            </button>
            {profiles.length > 1 && (
              <button className="icon bad" onClick={() => setAsk({ delete: p })} aria-label={`Delete ${p.name}`}>
                <Trash2 size={20} />
              </button>
            )}
          </div>
        ))}
        <form
          className="row"
          style={{ gap: 8, marginTop: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) onAddProfile(name);
          }}
        >
          <input className="field text" aria-label="New person's name" placeholder="Add a person" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn2" aria-label="Add person" style={{ minHeight: 52 }}>
            <Plus size={20} />
          </button>
        </form>

        <Title>Program</Title>
        <ProgramPicker programs={PROGRAMS} current={program} history={history} onSelect={onProgram} />
        <p className="small" style={{ marginTop: 10 }}>
          {weekLabel(week)}
          {week && ". "}
          Switching keeps every weight and workout in both programs.
        </p>
        <button className="link" onClick={() => setAsk({ restart: true })}>
          <RotateCcw size={18} /> Restart {program.name} at week 1
        </button>

        <Title>Workout</Title>
        <Choice label="Units" value={prefs.units} options={[["lb", "lb"], ["kg", "kg"]]} onChange={set("units")} />
        {!program.singleMode && <Choice label="Usual length" value={mode} options={[["full", "Full"], ["short", "Short"]]} onChange={onMode} />}
        <Toggle label="Start rest automatically" on={prefs.autoRest} onChange={set("autoRest")} />
        {canBeep && <Toggle label="Sound when rest ends" on={prefs.sound} onChange={set("sound")} />}
        {canVibrate && <Toggle label="Vibrate" on={prefs.haptics} onChange={set("haptics")} />}
        {canStayAwake && <Toggle label="Keep the screen on" note="While a workout is open" on={prefs.awake} onChange={set("awake")} />}
        <Toggle label="Exercise photos" on={prefs.images} onChange={set("images")} />

        <Title>Your data</Title>
        {history.length > 0 && (
          <button className="btn2 wide" onClick={() => download(history)}>
            <Download size={18} aria-hidden="true" /> Download history (CSV)
          </button>
        )}
        <SheetsSync history={history} profile={profile} />
      </Sheet>

      {ask && ask.delete && (
        <Confirm
          title={`Delete ${ask.delete.name}?`}
          text="This erases their workouts, weights and settings from this phone. It can't be undone."
          yes={`Delete ${ask.delete.name}`}
          danger
          onYes={() => {
            onDeleteProfile(ask.delete.id);
            setAsk(null);
          }}
          onNo={() => setAsk(null)}
        />
      )}
      {ask && ask.restart && (
        <Confirm
          title="Restart program?"
          text={`${program.name} goes back to week 1, day 1. Your past workouts, weights and records stay.`}
          yes="Restart at week 1"
          onYes={() => {
            onRestart();
            setAsk(null);
          }}
          onNo={() => setAsk(null)}
        />
      )}
    </>
  );
}
