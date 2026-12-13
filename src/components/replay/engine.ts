/** Pure helpers for the replay: searching, interpolation and geometry. */

/** Index of the last element whose key <= t (or -1). */
export function lastAtOrBefore<T>(arr: T[], t: number, key: (v: T) => number): number {
  let lo = 0, hi = arr.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (key(arr[mid]) <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return ans;
}

/** Interpolate an x/y position at time t in a flat [t,x,y,...] array. Returns null outside the data. */
export function sampleFlat(flat: number[] | undefined, t: number, maxGap = 6000): [number, number] | null {
  if (!flat || flat.length < 3) return null;
  const n = flat.length / 3;
  let lo = 0, hi = n - 1, i = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (flat[mid * 3] <= t) { i = mid; lo = mid + 1; } else hi = mid - 1;
  }
  if (i < 0) return flat[0] - t < 1500 ? [flat[1], flat[2]] : null;
  if (i >= n - 1) return t - flat[i * 3] < 1500 ? [flat[i * 3 + 1], flat[i * 3 + 2]] : null;
  const t0 = flat[i * 3], t1 = flat[i * 3 + 3];
  if (t1 - t0 > maxGap) return [flat[i * 3 + 1], flat[i * 3 + 2]];
  const f = (t - t0) / (t1 - t0 || 1);
  return [flat[i * 3 + 1] + (flat[i * 3 + 4] - flat[i * 3 + 1]) * f, flat[i * 3 + 2] + (flat[i * 3 + 5] - flat[i * 3 + 2]) * f];
}

export type Pt = [number, number];

/** Rotate and flip into screen space (y down). */
export function makeProjector(rotationDeg: number, flipY = true) {
  const a = (rotationDeg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return ([x, y]: Pt): Pt => {
    const rx = x * c - y * s, ry = x * s + y * c;
    return [rx, flipY ? -ry : ry];
  };
}

export function bounds(pts: Pt[]) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY, w: maxX - minX || 1, h: maxY - minY || 1 };
}

/** Cumulative arc lengths of a closed polyline, for placing a car at a fraction of a lap. */
export function arcTable(pts: Pt[]) {
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return cum;
}

export function pointAtFraction(pts: Pt[], cum: number[], frac: number): Pt {
  const total = cum[cum.length - 1];
  const d = (((frac % 1) + 1) % 1) * total;
  const i = Math.max(0, lastAtOrBefore(cum, d, (v) => v));
  const a = pts[i % pts.length], b = pts[(i + 1) % pts.length];
  const seg = cum[i + 1] - cum[i] || 1;
  const f = (d - cum[i]) / seg;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

export const SPEEDS = [1, 2, 4, 8, 16, 32, 64];

export type Car = { n: number; code: string; color: string; x: number; y: number; dim?: boolean };

export type TowerRow = {
  n: number;
  pos: number;
  code: string;
  name: string;
  team: string;
  color: string;
  gap: string;
  interval: string;
  lap: number;
  tyre?: string;
  tyreAge?: number;
  pits: number;
  last?: number | null;
  fastest?: boolean;
  status?: "PIT" | "OUT" | "DNF" | "FIN" | null;
  delta?: number; // places gained since the start
};

export type Flag = { kind: "GREEN" | "YELLOW" | "SC" | "VSC" | "RED" | "CHEQUERED" | "PRE"; label: string };

export type FeedItem = { t: number; kind: "flag" | "pit" | "pass" | "control" | "radio" | "info"; text: string; color?: string; url?: string };

export type Band = { from: number; to: number; kind: "SC" | "VSC" | "RED" | "YELLOW" };
export type Marker = { t: number; kind: "pit" | "pass" | "fastest" | "radio"; color?: string; label: string };
