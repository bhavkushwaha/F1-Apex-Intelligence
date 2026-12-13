"use client";
import { useMemo, useRef } from "react";
import type { Trace } from "@/lib/telemetry";
import { interp, monotone } from "./interp";

type Props = { ta: Trace; tb: Trace; colorA: string; colorB: string; codeA: string; codeB: string; hoverD: number | null; onHover: (d: number | null) => void };

const W = 1000;

export function TraceCharts({ ta, tb, colorA, colorB, codeA, codeB, hoverD, onHover }: Props) {
  // Normalise B onto A's distance so both laps share an x-axis
  const da = useMemo(() => monotone(ta.d), [ta]);
  const dbRaw = useMemo(() => monotone(tb.d), [tb]);
  const scaleB = (da[da.length - 1] || 1) / (dbRaw[dbRaw.length - 1] || 1);
  const db = useMemo(() => dbRaw.map((v) => v * scaleB), [dbRaw, scaleB]);
  const maxD = da[da.length - 1] || 1;

  const delta = useMemo(() => {
    // time B is behind A at each of A's distances (positive: B slower)
    return da.map((d, i) => interp(db, tb.t, d) - ta.t[i]);
  }, [da, db, ta, tb]);

  const rows: { id: string; label: string; unit: string; h: number; a: number[]; b?: number[]; min?: number; max?: number; step?: boolean; zero?: boolean; fmt?: (v: number) => string }[] = [
    { id: "speed", label: "Speed", unit: "km/h", h: 220, a: ta.speed, b: tb.speed, min: 0 },
    { id: "delta", label: `Gap, ${codeB} to ${codeA}`, unit: "s", h: 120, a: delta, zero: true, fmt: (v) => `${v > 0 ? "+" : ""}${v.toFixed(3)}` },
    { id: "throttle", label: "Throttle", unit: "%", h: 100, a: ta.throttle, b: tb.throttle, min: 0, max: 100 },
    { id: "brake", label: "Brake", unit: "", h: 60, a: ta.brake, b: tb.brake, min: 0, max: 100, step: true, fmt: (v) => (v > 0 ? "on" : "off") },
    { id: "gear", label: "Gear", unit: "", h: 100, a: ta.gear, b: tb.gear, min: 1, max: 8, step: true },
  ];

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Lap traces by distance</h2>
        <div className="flex items-center gap-4 text-xs font-normal">
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-5" style={{ background: colorA }} />{codeA}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-5" style={{ background: colorB, borderTop: "1px dashed" }} />{codeB}</span>
          {hoverD != null && <span className="num text-ink-2">{Math.round(hoverD)} m</span>}
        </div>
      </div>
      <div className="grid gap-1 p-3">
        {rows.map((r) => (
          <Strip key={r.id} {...r} da={da} db={db} maxD={maxD} colorA={r.id === "delta" ? "var(--color-ink-2)" : colorA} colorB={colorB} hoverD={hoverD} onHover={onHover} />
        ))}
        <div className="flex justify-between pl-[60px] text-[11px] text-mute"><span>0 m</span><span>{Math.round(maxD / 2)} m</span><span>{Math.round(maxD)} m</span></div>
      </div>
    </div>
  );
}

function Strip({ id: _id, label, unit, h, a, b, min, max, step, zero, fmt, da, db, maxD, colorA, colorB, hoverD, onHover }: {
  id: string; label: string; unit: string; h: number; a: number[]; b?: number[]; min?: number; max?: number; step?: boolean; zero?: boolean; fmt?: (v: number) => string;
  da: number[]; db: number[]; maxD: number; colorA: string; colorB: string; hoverD: number | null; onHover: (d: number | null) => void;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const all = [...a, ...(b || [])];
  let lo = min ?? Math.min(...all), hi = max ?? Math.max(...all);
  if (zero) { const m = Math.max(Math.abs(lo), Math.abs(hi), 0.05); lo = -m; hi = m; }
  const pad = 6;
  const x = (d: number) => (d / maxD) * W;
  const y = (v: number) => pad + (1 - (v - lo) / (hi - lo || 1)) * (h - pad * 2);
  const path = (ds: number[], vs: number[]) => {
    let s = "";
    for (let i = 0; i < ds.length; i++) {
      const px = x(ds[i]).toFixed(1), py = y(vs[i]).toFixed(1);
      if (i === 0) s += `M${px},${py}`;
      else if (step) s += `H${px}V${py}`;
      else s += `L${px},${py}`;
    }
    return s;
  };
  const f = fmt || ((v: number) => `${Math.round(v)}${unit ? ` ${unit}` : ""}`);
  const va = hoverD != null ? interp(da, a, hoverD) : null;
  const vb = hoverD != null && b ? interp(db, b, hoverD) : null;

  return (
    <div className="grid grid-cols-[56px_1fr] items-stretch gap-1">
      <div className="flex flex-col justify-center text-[11px] text-mute">
        <span className="font-semibold text-ink-2">{label}</span>
        {va != null && <span className="num" style={{ color: colorA }}>{f(va)}</span>}
        {vb != null && <span className="num" style={{ color: colorB }}>{f(vb)}</span>}
      </div>
      <svg ref={ref} viewBox={`0 0 ${W} ${h}`} preserveAspectRatio="none" className="w-full touch-none rounded-sm bg-panel-2/50" style={{ height: h * 0.8 }}
        onPointerMove={(e) => { const r = ref.current!.getBoundingClientRect(); onHover(((e.clientX - r.left) / r.width) * maxD); }}
        onPointerLeave={() => onHover(null)} role="img" aria-label={`${label} trace`}>
        {zero && <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="var(--color-line-2)" vectorEffect="non-scaling-stroke" />}
        {zero && <path d={`${path(da, a)}L${W},${y(0)}L0,${y(0)}Z`} fill="rgba(169,180,200,0.08)" />}
        {b && <path d={path(db, b)} fill="none" stroke={colorB} strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeDasharray={step ? undefined : "5 3"} />}
        <path d={path(da, a)} fill="none" stroke={colorA} strokeWidth={1.8} vectorEffect="non-scaling-stroke" />
        {hoverD != null && <line x1={x(hoverD)} x2={x(hoverD)} y1={0} y2={h} stroke="var(--color-ink)" strokeOpacity={0.5} vectorEffect="non-scaling-stroke" />}
      </svg>
    </div>
  );
}
