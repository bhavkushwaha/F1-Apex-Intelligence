"use client";
import { useMemo } from "react";
import type { Trace } from "@/lib/telemetry";
import { interp, monotone } from "./interp";

const SEGMENTS = 24;

/** Circuit drawn from driver A's line, each mini-sector coloured by whoever was quicker through it. */
export function DominanceMap({ ta, tb, colorA, colorB, hoverD }: { ta: Trace; tb: Trace; colorA: string; colorB: string; hoverD: number | null }) {
  const data = useMemo(() => {
    const da = monotone(ta.d);
    const dbRaw = monotone(tb.d);
    const k = (da[da.length - 1] || 1) / (dbRaw[dbRaw.length - 1] || 1);
    const db = dbRaw.map((v) => v * k);
    const total = da[da.length - 1] || 1;
    const raw = ta.x.map((x, i) => [x, ta.y[i]] as [number, number]).filter(([x, y]) => x || y);
    if (raw.length < 10) return null;
    // lay the circuit out landscape, the same way the replay map does
    const rot = bestRotation(raw);
    const a = (rot * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
    const turn = (x: number, y: number) => [x * c - y * sn, -(x * sn + y * c)] as [number, number];
    const pts = raw.map(([x, y]) => turn(x, y));
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const s = 340 / Math.max(maxX - minX, (maxY - minY) * 1.6);
    const ox = (360 - (maxX - minX) * s) / 2, oy = (230 - (maxY - minY) * s) / 2;
    const proj = (i: number) => {
      const [x, y] = turn(ta.x[i], ta.y[i]);
      return [(x - minX) * s + ox, (y - minY) * s + oy] as [number, number];
    };

    const segs = [] as { d: string; winner: "a" | "b"; gain: number }[];
    let aWins = 0;
    for (let g = 0; g < SEGMENTS; g++) {
      const d0 = (g / SEGMENTS) * total, d1 = ((g + 1) / SEGMENTS) * total;
      const tA = interp(da, ta.t, d1) - interp(da, ta.t, d0);
      const tB = interp(db, tb.t, d1) - interp(db, tb.t, d0);
      const idx = da.map((d, i) => (d >= d0 && d <= d1 ? i : -1)).filter((i) => i >= 0);
      if (idx.length < 2) continue;
      const path = idx.map((i, j) => `${j ? "L" : "M"}${proj(i)[0].toFixed(1)},${proj(i)[1].toFixed(1)}`).join("");
      const winner = tA <= tB ? "a" : "b";
      if (winner === "a") aWins++;
      segs.push({ d: path, winner, gain: Math.abs(tA - tB) });
    }
    let marker: [number, number] | null = null;
    if (hoverD != null) {
      let best = 0;
      for (let i = 0; i < da.length; i++) if (Math.abs(da[i] - hoverD) < Math.abs(da[best] - hoverD)) best = i;
      marker = proj(best);
    }
    return { segs, aWins, marker };
  }, [ta, tb, hoverD]);

  if (!data) return <p className="mt-4 text-sm text-mute">No position data for this lap.</p>;
  return (
    <div className="mt-3">
      <svg viewBox="0 0 360 230" className="mx-auto w-full" role="img" aria-label="Track dominance map">
        {data.segs.map((s, i) => (
          <path key={i} d={s.d} fill="none" stroke={s.winner === "a" ? colorA : colorB} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round">
            <title>{`Mini-sector ${i + 1}: ${(s.gain).toFixed(3)} s`}</title>
          </path>
        ))}
        {data.marker && <circle cx={data.marker[0]} cy={data.marker[1]} r={6} fill="#fff" stroke="#070b14" strokeWidth={2} />}
      </svg>
      <div className="mt-1 flex justify-between text-xs text-ink-2">
        <span><span className="font-bold" style={{ color: colorA }}>{data.aWins}</span> mini-sectors</span>
        <span>of {data.segs.length}</span>
        <span><span className="font-bold" style={{ color: colorB }}>{data.segs.length - data.aWins}</span> mini-sectors</span>
      </div>
    </div>
  );
}

function bestRotation(pts: [number, number][]) {
  let best = 0, bestScore = Infinity;
  for (let deg = 0; deg < 180; deg += 3) {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of pts) {
      const rx = x * c - y * s, ry = x * s + y * c;
      if (rx < minX) minX = rx; if (rx > maxX) maxX = rx;
      if (ry < minY) minY = ry; if (ry > maxY) maxY = ry;
    }
    const w = maxX - minX, h = maxY - minY;
    const score = w * h * (h > w ? 1.6 : 1);
    if (score < bestScore) { bestScore = score; best = deg; }
  }
  return best;
}
