"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * Landing hero. Five start lights come on one by one, go out together, and the headline
 * drops in while a car starts lapping Silverstone, where the championship began in 1950.
 * Reduced-motion visitors get the finished state straight away.
 */
export function LightsOutHero({ track, trackName }: { track: string; trackName: string }) {
  const [lit, setLit] = useState(0);
  const [go, setGo] = useState(false);
  const pathRef = useRef<SVGPathElement>(null);
  const trailRef = useRef<SVGPathElement>(null);
  const carRef = useRef<SVGGElement>(null);

  // start sequence
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setGo(true);
      return;
    }
    const timers: number[] = [];
    for (let k = 1; k <= 5; k++) timers.push(window.setTimeout(() => setLit(k), 350 + k * 520));
    // F1 holds the lights for a random moment before they go out
    timers.push(window.setTimeout(() => { setLit(0); setGo(true); }, 350 + 5 * 520 + 500 + Math.random() * 700));
    return () => timers.forEach(clearTimeout);
  }, []);

  // car lapping the outline
  useEffect(() => {
    if (!go) return;
    const path = pathRef.current, trail = trailRef.current, car = carRef.current;
    if (!path || !trail || !car) return;
    const len = path.getTotalLength();
    const trailLen = len * 0.16;
    trail.style.strokeDasharray = `${trailLen} ${len}`;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lap = 9000; // ms for one lap
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      // ease out of the start, then a steady lap
      const t = (now - t0) / lap;
      const s = still ? 0.62 : t < 0.25 ? 2 * t * t : t - 0.125;
      const d = (s % 1) * len;
      const p = path.getPointAtLength(d);
      car.setAttribute("transform", `translate(${p.x} ${p.y})`);
      trail.style.strokeDashoffset = String(-(d - trailLen));
      if (!still) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [go]);

  return (
    <section className="relative isolate -mx-3 overflow-hidden border-b border-line sm:-mx-5" aria-label="Apex">
      {/* track art */}
      <svg viewBox="-60 -60 1120 1120" className="pointer-events-none absolute -right-[18%] top-1/2 -z-10 h-[150%] -translate-y-1/2 opacity-90 sm:right-[-6%] sm:h-[135%] lg:right-[2%]" aria-hidden>
        <path d={track} fill="none" stroke="#1c1c21" strokeWidth={46} strokeLinejoin="round" />
        <path ref={pathRef} d={track} fill="none" stroke="#2c2c33" strokeWidth={3} strokeDasharray="10 14" />
        <path ref={trailRef} d={track} fill="none" stroke="url(#trail)" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round"
          style={{ opacity: go ? 1 : 0, transition: "opacity .6s", strokeDasharray: "0 99999" }} />
        <g ref={carRef} style={{ opacity: go ? 1 : 0, transition: "opacity .4s" }}>
          <circle r={26} fill="rgba(225,6,0,.22)" />
          <circle r={11} fill="#e10600" stroke="#fff" strokeWidth={4} />
        </g>
        <defs>
          <linearGradient id="trail" x1="0" x2="1">
            <stop offset="0" stopColor="#e10600" stopOpacity="0.15" />
            <stop offset="1" stopColor="#e10600" stopOpacity="0.95" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#050505_0%,rgba(5,5,5,.92)_38%,rgba(5,5,5,.35)_70%,rgba(5,5,5,.6)_100%)]" />

      <div className="mx-auto flex min-h-[calc(100svh-3.5rem)] max-w-[1680px] flex-col justify-center px-4 py-16 sm:px-8 lg:px-12">
        {/* gantry */}
        <div className="flex items-center gap-4" role="img" aria-label={go ? "Lights out" : `${lit} of 5 start lights on`}>
          <div className="flex gap-2">
            {[0, 1, 2, 3, 4].map((k) => (
              <div key={k} className="grid gap-1.5 rounded-md bg-[#0d0d10] p-1.5 ring-1 ring-line">
                {[0, 1].map((row) => (
                  <span key={row} className="block h-4 w-4 rounded-full transition-[background,box-shadow] duration-100 sm:h-5 sm:w-5"
                    style={{ background: lit > k ? "#e10600" : "#25252b", boxShadow: lit > k ? "0 0 18px rgba(225,6,0,.9)" : "none" }} />
                ))}
              </div>
            ))}
          </div>
          <p className={`display text-xl font-bold text-ink transition-opacity duration-300 sm:text-2xl ${go ? "opacity-100" : "opacity-0"}`}>
            Lights out, and away we go.
          </p>
        </div>

        <h1 className={`display mt-8 max-w-[14ch] text-[clamp(3.4rem,9vw,8.5rem)] font-extrabold uppercase leading-[0.86] transition-[opacity,transform] duration-700 ease-out ${go ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}
          style={{ fontWeight: 800 }}>
          Every car.<br />Every lap.<br /><span className="text-accent">Since 1950.</span>
        </h1>
        <p className={`mt-6 max-w-[54ch] text-base text-ink-2 transition-opacity delay-300 duration-700 sm:text-lg ${go ? "opacity-100" : "opacity-0"}`}>
          Apex is a pit wall for Formula 1 fans. Replay real races with every car on the map, put two drivers&apos; laps side by side,
          follow the title fight, and look up every champion since 1950.
        </p>
        <div className={`mt-8 flex flex-wrap gap-3 transition-opacity delay-500 duration-700 ${go ? "opacity-100" : "opacity-0"}`}>
          <Link href="/replay" className="btn h-11 px-5 text-base">Watch a race replay</Link>
          <Link href="/pit-wall" className="btn h-11 border border-line-2 bg-transparent px-5 text-base hover:border-ink-2">Open the pit wall</Link>
        </div>
        <p className="mt-auto pt-12 text-xs text-mute">The car is lapping {trackName}, home of the first World Championship race.</p>
      </div>
    </section>
  );
}
