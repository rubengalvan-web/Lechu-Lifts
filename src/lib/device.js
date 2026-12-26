// Optional phone features. Each says whether it exists, so settings only show
// switches that do something.
import { useEffect } from "react";

const Audio = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
export const canVibrate = typeof navigator !== "undefined" && "vibrate" in navigator;
export const canStayAwake = typeof navigator !== "undefined" && "wakeLock" in navigator;
export const canBeep = Boolean(Audio);

let ctx = null;

// Phones only allow sound after a tap, so this runs when a set is logged.
export function unlockSound() {
  if (!Audio) return;
  try {
    ctx = ctx || new Audio();
    if (ctx.state === "suspended") ctx.resume();
  } catch {
    /* sound is optional */
  }
}

export function beep() {
  if (!ctx || ctx.state !== "running") return;
  [0, 0.22].forEach((at) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
    gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + at);
    osc.stop(ctx.currentTime + at + 0.18);
  });
}

export function vibrate(pattern) {
  if (canVibrate) navigator.vibrate(pattern);
}

export function useStayAwake(on) {
  useEffect(() => {
    if (!on || !canStayAwake) return undefined;
    let lock = null;
    let ended = false;
    const get = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const l = await navigator.wakeLock.request("screen");
        if (ended) l.release();
        else lock = l;
      } catch {
        /* low battery or not allowed */
      }
    };
    get();
    document.addEventListener("visibilitychange", get);
    return () => {
      ended = true;
      document.removeEventListener("visibilitychange", get);
      if (lock) lock.release();
    };
  }, [on]);
}

// Keeps --vvh at the height left above the on-screen keyboard.
export function useKeyboardHeight() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const root = document.documentElement;
    const run = () => {
      const typing = window.innerHeight - vv.height > 140;
      root.style.setProperty("--vvh", typing ? `${vv.height}px` : "100dvh");
      root.classList.toggle("typing", typing);
      if (typing) window.scrollTo(0, 0);
    };
    run();
    vv.addEventListener("resize", run);
    return () => vv.removeEventListener("resize", run);
  }, []);
}
