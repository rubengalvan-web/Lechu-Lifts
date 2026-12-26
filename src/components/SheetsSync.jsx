import React, { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  getSheetsConfig,
  saveSheetsConfig,
  enqueueHistory,
  flushQueue,
  queueCount,
} from "../lib/sheets.js";

const ERRORS = {
  "not-configured": "Add the web app URL and token first.",
  network: "Couldn't reach Google. It will retry automatically later.",
  unauthorized: "The token doesn't match the one in your script.",
};

export default function SheetsSync({ history, profile }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [queued, setQueued] = useState(0);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const cfg = await getSheetsConfig();
      setUrl(cfg.url || "");
      setToken(cfg.token || "");
      setQueued(await queueCount());
    })();
  }, []);

  async function save() {
    await saveSheetsConfig({ url: url.trim(), token: token.trim() });
    setMsg("Saved on this device.");
  }

  async function run(backfill) {
    setBusy(true);
    setMsg("");
    await saveSheetsConfig({ url: url.trim(), token: token.trim() });
    if (backfill && profile) await enqueueHistory(profile, history);
    const r = await flushQueue();
    setQueued(r.remaining);
    if (r.error) setMsg(ERRORS[r.error] || `Sheet said: ${r.error}`);
    else setMsg(`Synced ${r.sent} session${r.sent === 1 ? "" : "s"} to your Sheet.`);
    setBusy(false);
  }

  return (
    <div style={{ marginTop: 8 }}>
      <button className="line" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span>
          Google Sheets sync
          {queued > 0 && <span className="small bad" style={{ display: "block" }}>{queued} waiting to send</span>}
        </span>
        <ChevronDown size={20} aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : "none" }} />
      </button>

      {open && (
        <div style={{ display: "grid", gap: 8 }}>
          <label>
            <span className="small">Web app URL (ends in /exec)</span>
            <input type="url" className="field text" value={url} onChange={(e) => setUrl(e.target.value)} />
          </label>
          <label>
            <span className="small">Token (same as in your script)</span>
            <input type="text" autoComplete="off" className="field text" value={token} onChange={(e) => setToken(e.target.value)} />
          </label>
          <button className="btn2 wide dark" onClick={() => run(true)} disabled={busy}>
            {busy ? "Syncing" : "Sync all history"}
          </button>
          <button className="btn2 wide" onClick={save} disabled={busy}>
            Save without syncing
          </button>
          {queued > 0 && (
            <button className="link" onClick={() => run(false)} disabled={busy}>
              Retry {queued} waiting
            </button>
          )}
          {msg && (
            <p className="small strong" role="status">
              {msg}
            </p>
          )}
          <p className="small">New workouts sync when you finish them. The URL and token stay on this phone.</p>
        </div>
      )}
    </div>
  );
}
