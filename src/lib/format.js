// Weights are stored in lb. These convert for display and back.
const KG = 2.2046226218;
const trim = (n, d) => String(Number(n.toFixed(d)));

export const toDisplay = (lb, unit) => (unit === "kg" ? lb / KG : lb);

export function weightText(w, unit) {
  if (w === "" || w == null) return "";
  if (typeof w !== "number") return String(w);
  return unit === "kg" ? trim(w / KG, 1) : trim(w, 2);
}

// Typed text -> lb number, "" or a band label.
export function parseWeight(text, unit) {
  const t = text.trim().replace(",", ".");
  if (t === "") return "";
  const n = Number(t);
  if (!Number.isFinite(n)) return text.trim();
  return unit === "kg" ? Math.round(n * KG * 100) / 100 : n;
}

export const bigNumber = (n) => Math.round(n).toLocaleString("en-US");
export const volumeText = (lb, unit) => `${bigNumber(toDisplay(lb, unit))} ${unit}`;

export function setText(s, ex, unit) {
  if (ex.timed) return `${s.r}s`;
  const reps = ex.carry ? `${s.r} steps` : s.r;
  if (s.w === "" || s.w == null || s.w === 0) return `${reps} ${ex.carry ? "" : "reps"}`.trim();
  return `${weightText(s.w, unit)}${typeof s.w === "number" ? ` ${unit}` : " band"} × ${reps}`;
}

export function clock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const dayName = (dayId) => `Day ${dayId.replace("day", "")}`;
export const shortDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const longDate = (d) => new Date(d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

export function restText(seconds) {
  if (seconds == null) return "";
  if (seconds === 0) return "No rest";
  return seconds % 60 === 0 ? `Rest ${seconds / 60} min` : `Rest ${seconds}s`;
}
