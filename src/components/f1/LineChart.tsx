"use client";
import { useMemo, useRef, useState } from "react";

export type Series = { id: string; label: string; color: string; dashed?: boolean; values: (number | null)[] };

type Props = {
  series: Series[];
  xLabels: string[]; // tooltip title per x index
  /** label every n-th x position (1-based numbering); props stay serialisable for server pages */
  tickEvery?: number;
  firstTick?: string; // label for index 0, e.g. "Grid"
  height?: number;
  yPrefix?: string;
  invert?: boolean; // e.g. positions, where 1 is the top
  yMin?: number;
  yMax?: number;
  endLabels?: boolean;
  ariaLabel: string;
};

/** Multi-series line chart with a crosshair tooltip and de-collided end labels. */
export function LineChart({ series, xLabels, tickEvery = 2, firstTick, height = 380, yPrefix = "", invert = false, yMin, yMax, endLabels = true, ariaLabel }: Props) {
  const yFormat = (v: number) => `${yPrefix}${v}`;
  const xTicks = (i: number) => (i === 0 && firstTick ? firstTick : (firstTick ? i : i + 1) % tickEvery === 0 ? String(firstTick ? i : i + 1) : null);
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const W = 1000, H = height, padL = 44, padR = endLabels ? 110 : 16, padT = 12, padB = 28;
  const n = xLabels.length;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null));
  const lo = yMin ?? Math.min(0, ...all), hi = yMax ?? Math.max(1, ...all);
  const x = (i: number) => padL + (n <= 1 ? 0 : (i / (n - 1)) * (W - padL - padR));
  const y = (v: number) => {
    const f = (v - lo) / (hi - lo || 1);
    return invert ? padT + f * (H - padT - padB) : H - padB - f * (H - padT - padB);
  };
  const ticks = useMemo(() => {
    const span = hi - lo;
    const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500].find((s) => span / s <= 6) || 1000;
    const out: number[] = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(v);
    return out;
  }, [lo, hi]);

  const ends = useMemo(() => {
    if (!endLabels) return [];
    const items = series.map((s) => {
      let i = s.values.length - 1;
      while (i >= 0 && s.values[i] == null) i--;
      return { s, i, yy: i >= 0 ? y(s.values[i]!) : 0 };
    }).filter((e) => e.i >= 0).sort((a, b) => a.yy - b.yy);
    for (let k = 1; k < items.length; k++) if (items[k].yy - items[k - 1].yy < 13) items[k].yy = items[k - 1].yy + 13;
    return items;
  }, [series, endLabels]); // eslint-disable-line react-hooks/exhaustive-deps

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - padL) / (W - padL - padR)) * (n - 1));
    setHover(i >= 0 && i < n ? i : null);
  };

  const rows = hover != null
    ? series.map((s) => ({ s, v: s.values[hover] })).filter((r) => r.v != null).sort((a, b) => (invert ? a.v! - b.v! : b.v! - a.v!))
    : [];

  return (
    <div className="relative">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none" role="img" aria-label={ariaLabel} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeWidth={1} />
            <text x={padL - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--color-mute)">{yFormat(v)}</text>
          </g>
        ))}
        {xLabels.map((_, i) => {
          const t = xTicks(i);
          return t ? <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--color-mute)">{t}</text> : null;
        })}
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={padT} y2={H - padB} stroke="var(--color-ink-2)" strokeOpacity={0.4} />}
        {series.map((s) => {
          let d = "", pen = false;
          s.values.forEach((v, i) => {
            if (v == null) { pen = false; return; }
            d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
            pen = true;
          });
          const dim = focus && focus !== s.id;
          return (
            <path key={s.id} d={d} fill="none" stroke={s.color} strokeWidth={focus === s.id ? 3 : 2} strokeDasharray={s.dashed ? "6 4" : undefined}
              strokeLinejoin="round" strokeLinecap="round" opacity={dim ? 0.18 : 1} onPointerEnter={() => setFocus(s.id)} onPointerLeave={() => setFocus(null)} />
          );
        })}
        {hover != null && rows.map((r) => (
          <circle key={r.s.id} cx={x(hover)} cy={y(r.v!)} r={4} fill={r.s.color} stroke="var(--color-panel)" strokeWidth={2} />
        ))}
        {ends.map((e) => (
          <g key={e.s.id} opacity={focus && focus !== e.s.id ? 0.3 : 1} onPointerEnter={() => setFocus(e.s.id)} onPointerLeave={() => setFocus(null)}>
            <line x1={x(e.i) + 4} x2={W - padR + 6} y1={y(e.s.values[e.i]!)} y2={e.yy} stroke={e.s.color} strokeOpacity={0.4} />
            <rect x={W - padR + 8} y={e.yy - 4} width={3} height={8} fill={e.s.color} />
            <text x={W - padR + 15} y={e.yy + 4} fontSize={11} fill="var(--color-ink)" fontWeight={600}>{e.s.label}</text>
          </g>
        ))}
      </svg>
      {hover != null && rows.length > 0 && (
        <div className="pointer-events-none absolute top-2 z-10 min-w-[170px] rounded border border-line-2 bg-night/95 p-2 text-xs shadow-xl"
          style={{ left: `${(x(hover) / W) * 100}%`, transform: x(hover) > W * 0.6 ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}>
          <div className="mb-1 font-semibold text-ink">{xLabels[hover]}</div>
          {rows.slice(0, 12).map((r) => (
            <div key={r.s.id} className="flex items-center gap-2 py-px">
              <span className="h-2 w-2 rounded-full" style={{ background: r.s.color }} />
              <span className="text-ink-2">{r.s.label}</span>
              <span className="num ml-auto font-semibold text-ink">{yFormat(r.v!)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
