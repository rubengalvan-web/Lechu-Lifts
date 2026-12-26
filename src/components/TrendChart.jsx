import React from "react";
import { shortDate } from "../lib/format.js";

// Line chart in plain SVG. Every point is a button with a finger-size target.
export default function TrendChart({ points, selected, onSelect, format, label }) {
  const W = 360;
  const H = 200;
  const pad = { l: 46, r: 18, t: 20, b: 28 };
  const values = points.map((p) => p.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const room = (hi - lo || hi * 0.1 || 1) * 0.15;
  const min = Math.max(0, lo - room);
  const max = hi + room;
  const x = (i) => (points.length === 1 ? (pad.l + W - pad.r) / 2 : pad.l + (i * (W - pad.l - pad.r)) / (points.length - 1));
  const y = (v) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const ticks = hi === lo ? [hi] : [lo, hi];
  const text = { font: "500 12px var(--mono)", fill: "var(--muted)" };
  const step = (W - pad.l - pad.r) / Math.max(1, points.length - 1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="group" aria-label={label} style={{ display: "block" }}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--border)" />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" style={text}>
            {format(t)}
          </text>
        </g>
      ))}
      <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} fill="none" stroke="var(--success)" strokeWidth="2.5" strokeLinejoin="round" />
      {points.map((p, i) => (
        <g
          key={i}
          role="button"
          tabIndex={0}
          aria-pressed={i === selected}
          aria-label={`${shortDate(p.session.date)}: ${format(p.value)}`}
          onClick={() => onSelect(i)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelect(i);
            }
          }}
          style={{ cursor: "pointer" }}
        >
          <rect x={x(i) - Math.min(24, step / 2)} y={0} width={Math.min(48, step)} height={H} fill="transparent" />
          <circle cx={x(i)} cy={y(p.value)} r={i === selected ? 8 : 4.5} fill={i === selected ? "var(--accent)" : "var(--success)"} stroke="var(--primary)" strokeWidth={i === selected ? 2.5 : 0} />
        </g>
      ))}
      <text x={x(0)} y={H - 6} textAnchor={points.length === 1 ? "middle" : "start"} style={text}>
        {shortDate(points[0].session.date)}
      </text>
      {points.length > 1 && (
        <text x={x(points.length - 1)} y={H - 6} textAnchor="end" style={text}>
          {shortDate(points[points.length - 1].session.date)}
        </text>
      )}
    </svg>
  );
}
