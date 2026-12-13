"use client";
import { useEffect, useState } from "react";
import { FACTS } from "@/data/facts";

/**
 * Loading state: the five start lights come on one by one while an F1 fact rotates underneath.
 */
export function FactLoader({ label = "Loading race data…", hint, className = "" }: { label?: string; hint?: string; className?: string }) {
  const [i, setI] = useState<number | null>(null);
  const [lit, setLit] = useState(0);
  useEffect(() => {
    setI(Math.floor(Math.random() * FACTS.length));
    const f = setInterval(() => setI((v) => ((v ?? 0) + 1) % FACTS.length), 6000);
    const l = setInterval(() => setLit((v) => (v + 1) % 7), 550);
    return () => { clearInterval(f); clearInterval(l); };
  }, []);
  return (
    <div className={`grid place-items-center px-6 py-10 text-center ${className}`} role="status" aria-live="polite">
      <div className="flex gap-2.5" aria-hidden>
        {[0, 1, 2, 3, 4].map((k) => (
          <div key={k} className="grid gap-1.5 rounded-md bg-night p-1.5 ring-1 ring-line">
            {[0, 1].map((row) => (
              <span key={row} className="block h-4 w-4 rounded-full transition-colors duration-150 sm:h-5 sm:w-5"
                style={{ background: lit > k && lit <= 5 ? "var(--color-accent)" : "#2a2a30", boxShadow: lit > k && lit <= 5 ? "0 0 14px rgba(225,6,0,0.8)" : "none" }} />
            ))}
          </div>
        ))}
      </div>
      <p className="mt-5 text-sm font-semibold text-ink">{label}</p>
      {hint && <p className="mt-0.5 text-xs text-mute">{hint}</p>}
      <div className="mt-6 max-w-md border-t border-line pt-4">
        <p className="text-[11px] font-semibold text-accent">Did you know?</p>
        <p className="mt-1 min-h-[3rem] text-sm text-ink-2">{i == null ? " " : FACTS[i]}</p>
      </div>
    </div>
  );
}
