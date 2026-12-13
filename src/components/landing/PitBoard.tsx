"use client";
import { useEffect, useState } from "react";
import { FACTS } from "@/data/facts";

/** A pit board hung over the wall, one fact per lap. Visitors flip it themselves. */
export function PitBoard() {
  const [i, setI] = useState(0);
  useEffect(() => setI(Math.floor(Math.random() * FACTS.length)), []);
  const next = () => setI((v) => (v + 1) % FACTS.length);
  const prev = () => setI((v) => (v - 1 + FACTS.length) % FACTS.length);
  return (
    <div className="relative mx-auto w-full max-w-3xl">
      {/* the pole */}
      <div className="absolute -top-10 left-1/2 h-10 w-2 -translate-x-1/2 rounded-t bg-gradient-to-b from-transparent to-[#3a3a42]" aria-hidden />
      <div className="relative rounded-lg border-[6px] border-[#1d1d22] bg-[#0a0a0c] p-6 shadow-[0_30px_80px_-20px_rgba(225,6,0,.35)] sm:p-9">
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-[#2a2a31] pb-3">
          <span className="display text-2xl font-bold text-accent sm:text-3xl">BOX FACT</span>
          <span className="display num text-2xl font-bold text-[#ffd23f] sm:text-3xl" aria-label={`Fact ${i + 1} of ${FACTS.length}`}>
            L{String(i + 1).padStart(2, "0")}/{FACTS.length}
          </span>
        </div>
        <p key={i} className="display mt-5 min-h-[6.5rem] text-[clamp(1.5rem,3.2vw,2.35rem)] font-semibold leading-[1.08] text-white motion-safe:animate-[flip_.35s_ease-out]" aria-live="polite">
          {FACTS[i]}
        </p>
        <div className="mt-6 flex gap-2">
          <button onClick={prev} className="chip h-9 px-4" aria-label="Previous fact">Previous</button>
          <button onClick={next} className="btn h-9">Next fact</button>
        </div>
      </div>
    </div>
  );
}
