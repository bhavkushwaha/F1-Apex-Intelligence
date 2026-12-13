"use client";
import { useRef, useState } from "react";
import { fmtClock } from "@/lib/format";
import type { Band, Marker } from "./engine";

const BAND: Record<Band["kind"], string> = {
  SC: "rgba(255,210,63,0.35)",
  VSC: "rgba(255,210,63,0.18)",
  YELLOW: "rgba(255,210,63,0.10)",
  RED: "rgba(255,77,77,0.45)",
};

type Props = {
  t: number;
  duration: number;
  lapTicks: { t: number; lap: number }[];
  bands: Band[];
  markers: Marker[];
  buffered: { from: number; to: number }[];
  onSeek: (t: number) => void;
};

export function Scrubber({ t, duration, lapTicks, bands, markers, buffered, onSeek }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const dragging = useRef(false);
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / duration) * 100))}%`;

  const at = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.max(0, Math.min(duration, ((clientX - r.left) / r.width) * duration));
  };
  const lapAt = (v: number) => {
    let lap = 0;
    for (const k of lapTicks) if (k.t <= v) lap = k.lap;
    return lap;
  };
  const every = lapTicks.length > 60 ? 10 : 5;

  return (
    <div className="select-none">
      <div
        ref={ref}
        className="relative h-9 cursor-pointer touch-none"
        role="slider"
        tabIndex={0}
        aria-label="Race timeline"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration / 1000)}
        aria-valuenow={Math.round(t / 1000)}
        aria-valuetext={`Lap ${lapAt(t)}, ${fmtClock(t)}`}
        onPointerDown={(e) => { dragging.current = true; (e.target as HTMLElement).setPointerCapture(e.pointerId); onSeek(at(e.clientX)); }}
        onPointerMove={(e) => { setHover(at(e.clientX)); if (dragging.current) onSeek(at(e.clientX)); }}
        onPointerUp={() => { dragging.current = false; }}
        onPointerLeave={() => setHover(null)}
      >
        {/* rail */}
        <div className="absolute inset-x-0 top-[14px] h-[8px] rounded-sm bg-panel-2" />
        {buffered.map((b, i) => (
          <div key={i} className="absolute top-[14px] h-[8px] bg-line-2" style={{ left: pct(b.from), width: `calc(${pct(b.to)} - ${pct(b.from)})` }} />
        ))}
        {bands.map((b, i) => (
          <div key={i} className="absolute top-[10px] h-[16px] rounded-sm" style={{ left: pct(b.from), width: `max(3px, calc(${pct(b.to)} - ${pct(b.from)}))`, background: BAND[b.kind] }} title={b.kind === "SC" ? "Safety car" : b.kind === "VSC" ? "Virtual safety car" : b.kind === "RED" ? "Red flag" : "Yellow"} />
        ))}
        <div className="absolute left-0 top-[14px] h-[8px] rounded-l-sm bg-purple/70" style={{ width: pct(t) }} />
        {lapTicks.map((k) =>
          k.lap % every === 0 ? (
            <div key={k.lap} className="absolute top-[24px] text-[10px] text-mute" style={{ left: pct(k.t), transform: "translateX(-50%)" }}>
              <div className="mx-auto h-[4px] w-px bg-line-2" />L{k.lap}
            </div>
          ) : null,
        )}
        {markers.map((m, i) => (
          <div key={i} className="absolute top-[4px] h-[7px] w-[3px] rounded-sm" style={{ left: pct(m.t), background: m.color || "var(--color-ink-2)" }} title={m.label} />
        ))}
        {/* playhead */}
        <div className="absolute top-[6px] h-[24px] w-[3px] -translate-x-1/2 rounded bg-white shadow-[0_0_10px_rgba(177,92,255,0.9)]" style={{ left: pct(t) }} />
        {hover != null && (
          <div className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded bg-night px-2 py-0.5 text-[11px] font-semibold text-ink ring-1 ring-line-2" style={{ left: pct(hover) }}>
            Lap {lapAt(hover) || "–"} · {fmtClock(hover)}
          </div>
        )}
      </div>
    </div>
  );
}
