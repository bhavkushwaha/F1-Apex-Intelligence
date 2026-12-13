"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "idle" | "lighting" | "armed" | "go" | "result" | "jump";

const VERDICTS: [number, string][] = [
  [180, "Pole-position reflexes. Are you sure you didn't anticipate?"],
  [220, "That's a proper Formula 1 getaway."],
  [270, "Solid launch. You'd hold your place into Turn 1."],
  [340, "A touch of wheelspin. Lost a couple of places off the line."],
  [Infinity, "Bogged down. The pack is already through Turn 1."],
];

/** Five red lights, then lights out: click as fast as you can. */
export function ReactionTest() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [lit, setLit] = useState(0);
  const [ms, setMs] = useState<number | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const timers = useRef<number[]>([]);
  const outAt = useRef(0);

  const clear = () => { timers.current.forEach((t) => clearTimeout(t)); timers.current = []; };
  useEffect(() => {
    const b = Number(localStorage.getItem("apex-best-reaction"));
    if (b > 0) setBest(b);
    return clear;
  }, []);

  const start = useCallback(() => {
    clear();
    setMs(null);
    setLit(0);
    setPhase("lighting");
    for (let k = 1; k <= 5; k++) {
      timers.current.push(window.setTimeout(() => { setLit(k); if (k === 5) setPhase("armed"); }, k * 900));
    }
    const hold = 5 * 900 + 400 + Math.random() * 2600;
    timers.current.push(window.setTimeout(() => { setLit(0); setPhase("go"); outAt.current = performance.now(); }, hold));
  }, []);

  const hit = useCallback(() => {
    if (phase === "idle" || phase === "result" || phase === "jump") return start();
    if (phase === "lighting" || phase === "armed") { clear(); setLit(0); setPhase("jump"); return; }
    if (phase === "go") {
      const t = Math.round(performance.now() - outAt.current);
      setMs(t);
      setPhase("result");
      if (!best || t < best) { setBest(t); localStorage.setItem("apex-best-reaction", String(t)); }
    }
  }, [phase, best, start]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || phase === "idle") return;
      e.preventDefault();
      hit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hit, phase]);

  const verdict = ms != null ? VERDICTS.find(([cap]) => ms < cap)![1] : null;
  const label = {
    idle: "Start the lights",
    lighting: "Wait for it…",
    armed: "Wait for it…",
    go: "GO!",
    result: "Try again",
    jump: "Try again",
  }[phase];

  return (
    <div className="panel relative overflow-hidden">
      <div className="panel-head"><h2>Lights-out reaction test</h2><span className="text-xs text-mute">click or press space</span></div>
      <button
        type="button"
        onPointerDown={(e) => { e.preventDefault(); hit(); }}
        onKeyDown={(e) => { if (e.key === "Enter") hit(); }}
        className="grid w-full cursor-pointer select-none place-items-center gap-5 px-5 py-8 text-center outline-none"
        aria-live="polite"
      >
        <div className="flex gap-2 sm:gap-3" aria-hidden>
          {[1, 2, 3, 4, 5].map((k) => (
            <div key={k} className="grid gap-1.5 rounded-lg bg-night p-1.5 ring-1 ring-line sm:p-2">
              {[0, 1].map((row) => (
                <span key={row} className="block h-6 w-6 rounded-full transition-[background,box-shadow] duration-75 sm:h-9 sm:w-9"
                  style={{ background: lit >= k ? "var(--color-accent)" : "#26262c", boxShadow: lit >= k ? "0 0 22px rgba(225,6,0,0.85)" : "inset 0 2px 4px rgba(0,0,0,0.6)" }} />
              ))}
            </div>
          ))}
        </div>
        <div className="min-h-[5.5rem]">
          {phase === "result" && ms != null ? (
            <>
              <div className="display num text-6xl font-bold text-ink" style={{ fontWeight: 800 }}>{ms}<span className="ml-1 text-2xl text-mute">ms</span></div>
              <p className="mt-1 text-sm text-ink-2">{verdict}</p>
            </>
          ) : phase === "jump" ? (
            <>
              <div className="display text-5xl font-bold text-accent" style={{ fontWeight: 800 }}>JUMP START</div>
              <p className="mt-1 text-sm text-ink-2">That earns a penalty. Wait for all five lights to go out.</p>
            </>
          ) : (
            <>
              <div className={`display text-5xl font-bold ${phase === "go" ? "text-green" : "text-ink"}`} style={{ fontWeight: 800 }}>{label}</div>
              <p className="mt-1 text-sm text-ink-2">{phase === "idle" ? "F1 drivers react in roughly 0.2 seconds. How close can you get?" : " "}</p>
            </>
          )}
        </div>
        {(phase === "result" || phase === "jump") && <span className="btn">{label}</span>}
      </button>
      <div className="flex items-center justify-between border-t border-line px-4 py-2 text-xs text-mute">
        <span>Your best: <b className="num text-ink">{best ? `${best} ms` : "no time yet"}</b></span>
        <span>Saved on this device only</span>
      </div>
    </div>
  );
}
