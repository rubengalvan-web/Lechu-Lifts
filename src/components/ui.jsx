import React, { useEffect, useRef } from "react";
import { Dumbbell, X } from "lucide-react";
import { EXERCISE_INFO, variant } from "../data/exerciseInfo.js";

const BASE = import.meta.env.BASE_URL;
export const photo = (name) => `${BASE}ex/${name}.webp`;

// Bottom sheet. Escape, the X and tapping outside all close it; focus moves in
// and goes back to where it was.
export function Sheet({ title, onClose, children, label }) {
  const ref = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement;
    ref.current.focus();
    const key = (e) => {
      const sheets = document.querySelectorAll(".sheet");
      if (sheets[sheets.length - 1] !== ref.current) return;
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab") return;
      const items = ref.current.querySelectorAll("button:not(:disabled), input, select, textarea, a[href]");
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      if (before && before.focus) before.focus();
    };
  }, []);
  return (
    <div className="shade" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label || title} tabIndex={-1} ref={ref}>
        <header>
          <h2 className="h h-sec">{title}</h2>
          <button className="icon" onClick={onClose} aria-label="Close">
            <X size={22} />
          </button>
        </header>
        <div className="in">{children}</div>
      </div>
    </div>
  );
}

export function Confirm({ title, text, yes, no = "Go back", danger, onYes, onNo }) {
  return (
    <Sheet title={title} onClose={onNo}>
      <p style={{ marginBottom: 16 }}>{text}</p>
      <button className={`btn2 wide ${danger ? "danger" : "dark"}`} onClick={onYes}>
        {yes}
      </button>
      <button className="btn2 wide" style={{ marginTop: 8 }} onClick={onNo}>
        {no}
      </button>
    </Sheet>
  );
}

// Decorative next to a name that says the same thing, so alt is empty.
export function Thumb({ ex, show = true }) {
  if (show && ex.img) return <img className="thumb" src={photo(`${ex.img}-1`)} alt="" loading="lazy" style={{ objectPosition: ex.pos }} />;
  return (
    <span className="thumb tile" aria-hidden="true">
      <Dumbbell size={24} />
    </span>
  );
}

export const plainName = (id, fallback) => {
  const [slot, key] = String(id).split("~");
  if (!EXERCISE_INFO[slot]) return fallback;
  return variant({ id: slot, name: fallback }, key ? id : undefined).name;
};
