"use client";
import { useMemo } from "react";
import { fmtLap } from "@/lib/format";
import { ReplayShell, type ReplaySource } from "./ReplayShell";
import { arcTable, lastAtOrBefore, pointAtFraction, type Car, type FeedItem, type Marker, type Pt, type TowerRow } from "./engine";

export type ClassicData = {
  title: string;
  subtitle: string;
  totalLaps: number;
  outline: Pt[];
  drivers: { id: string; code: string; name: string; team: string; color: string; grid: number; status: string; finished: boolean }[];
  /** per driver id: lap times in ms, index 0 = lap 1 */
  laps: Record<string, number[]>;
  pits: { id: string; lap: number; duration: number | null }[];
};

const fmtSec = (ms: number) => `+${(ms / 1000).toFixed(ms < 10_000 ? 3 : 1)}`;

export function ClassicReplay({ data }: { data: ClassicData }) {
  const source = useMemo<ReplaySource>(() => {
    const arc = arcTable(data.outline);
    const cum: Record<string, number[]> = {};
    let maxT = 0;
    for (const d of data.drivers) {
      const times = data.laps[d.id] || [];
      const c = [0];
      for (const ms of times) c.push(c[c.length - 1] + ms);
      cum[d.id] = c;
      maxT = Math.max(maxT, c[c.length - 1]);
    }
    const byId = new Map(data.drivers.map((d) => [d.id, d]));

    /** Laps completed as a fraction (2.5 = halfway round lap 3). */
    const progress = (id: string, t: number) => {
      const c = cum[id];
      if (!c || c.length < 2) return 0;
      if (t >= c[c.length - 1]) return c.length - 1;
      const k = lastAtOrBefore(c, t, (v) => v);
      return k + (t - c[k]) / (c[k + 1] - c[k]);
    };
    /** When did this driver reach a given progress? */
    const timeAt = (id: string, p: number) => {
      const c = cum[id];
      const k = Math.floor(p);
      if (k >= c.length - 1) return c[c.length - 1];
      return c[k] + (c[k + 1] - c[k]) * (p - k);
    };

    const ticks: { t: number; lap: number }[] = [];
    for (let lap = 1; lap <= data.totalLaps; lap++) {
      let best = Infinity;
      for (const c of Object.values(cum)) if (c.length > lap - 1 && c[lap - 1] < best && c.length > lap) best = c[lap - 1];
      if (Number.isFinite(best)) ticks.push({ t: best, lap });
    }

    const completions: { t: number; id: string; ms: number; lap: number }[] = [];
    for (const d of data.drivers) {
      (data.laps[d.id] || []).forEach((ms, i) => completions.push({ t: cum[d.id][i + 1], id: d.id, ms, lap: i + 1 }));
    }
    completions.sort((a, b) => a.t - b.t);
    const bestline: typeof completions = [];
    for (const c of completions) if (c.lap > 1 && (!bestline.length || c.ms < bestline[bestline.length - 1].ms)) bestline.push(c);

    const pitsBy = new Map<string, { lap: number; duration: number | null }[]>();
    for (const p of data.pits) {
      if (!pitsBy.has(p.id)) pitsBy.set(p.id, []);
      pitsBy.get(p.id)!.push(p);
    }
    const isOut = (id: string, t: number) => {
      const d = byId.get(id)!;
      const c = cum[id];
      return !d.finished && t > (c?.[c.length - 1] ?? 0) + 4000;
    };

    let cache = { t: -1e12, rows: [] as TowerRow[] };
    const getTower = (t: number): TowerRow[] => {
      if (Math.abs(t - cache.t) < 250) return cache.rows;
      const live = data.drivers.map((d) => ({ d, p: progress(d.id, t), out: isOut(d.id, t) }));
      live.sort((a, b) => Number(a.out) - Number(b.out) || b.p - a.p || a.d.grid - b.d.grid);
      const leader = live[0];
      const bi = lastAtOrBefore(bestline, t, (v) => v.t);
      const rows = live.map((x, i) => {
        const lap = Math.min(data.totalLaps, Math.floor(x.p) + 1);
        const gapMs = i === 0 ? 0 : t - timeAt(leader.d.id, Math.min(x.p, leader.p));
        const ahead = live[i - 1];
        const intMs = i === 0 ? 0 : t - timeAt(ahead.d.id, Math.min(x.p, ahead.p));
        const lapsDown = Math.floor(leader.p) - Math.floor(x.p) - (leader.p % 1 < x.p % 1 ? 1 : 0);
        const pits = (pitsBy.get(x.d.id) || []).filter((p) => cum[x.d.id][p.lap] != null && cum[x.d.id][p.lap] <= t);
        const inPit = (pitsBy.get(x.d.id) || []).some((p) => {
          const at = cum[x.d.id][p.lap];
          return at != null && Math.abs(t - at) < ((p.duration ?? 22) * 1000) / 2;
        });
        const k = Math.floor(x.p);
        const finished = k >= (cum[x.d.id].length - 1) && x.d.finished;
        return {
          n: i, pos: i + 1, code: x.d.code, name: x.d.name, team: x.d.team, color: x.d.color,
          gap: i === 0 ? "" : lapsDown >= 1 ? `+${lapsDown} lap${lapsDown > 1 ? "s" : ""}` : fmtSec(Math.max(0, gapMs)),
          interval: i === 0 ? "" : fmtSec(Math.max(0, intMs)),
          lap,
          pits: pits.length,
          last: k >= 1 ? (data.laps[x.d.id][k - 1] ?? 0) / 1000 : null,
          fastest: bi >= 0 && bestline[bi].id === x.d.id,
          status: x.out ? "DNF" : inPit ? "PIT" : finished ? "FIN" : null,
          delta: x.out ? 0 : x.d.grid ? x.d.grid - (i + 1) : 0,
          _id: x.d.id,
        } as TowerRow & { _id: string };
      });
      // stable numeric key per driver for the tower animation
      rows.forEach((r) => { r.n = data.drivers.findIndex((d) => d.id === (r as TowerRow & { _id: string })._id); });
      cache = { t, rows };
      return rows;
    };

    const getCars = (t: number): Car[] => {
      const rows = getTower(t);
      const cars: Car[] = [];
      for (const r of rows) {
        if (r.status === "DNF") continue;
        const d = data.drivers[r.n];
        // line up on a staggered grid behind the start, closing up over the first lap
        const p = progress(d.id, t);
        const slot = d.grid > 0 ? d.grid - 1 : data.drivers.length;
        const shown = p - slot * 0.0045 * Math.max(0, 1 - p);
        const [x, y] = pointAtFraction(data.outline, arc, shown);
        cars.push({ n: r.n, code: d.code, color: d.color, x, y, dim: r.status === "PIT" || r.status === "FIN" });
      }
      return cars;
    };

    const markers: Marker[] = data.pits
      .map((p) => {
        const c = cum[p.id]?.[p.lap];
        const d = byId.get(p.id);
        return c != null ? { t: c, kind: "pit" as const, color: d?.color, label: `${d?.code} pit stop, lap ${p.lap}` } : null;
      })
      .filter(Boolean) as Marker[];

    // feed: pit stops, lead changes, retirements, new fastest laps
    const events: FeedItem[] = [];
    for (const p of data.pits) {
      const c = cum[p.id]?.[p.lap];
      const d = byId.get(p.id);
      if (c != null) events.push({ t: c, kind: "pit", text: `${d?.code} pits at the end of lap ${p.lap}${p.duration ? ` (${p.duration.toFixed(1)} s in the lane)` : ""}`, color: d?.color });
    }
    for (const d of data.drivers) {
      if (!d.finished) {
        const c = cum[d.id];
        events.push({ t: (c?.[c.length - 1] ?? 0) + 4000, kind: "info", text: `${d.code} retires: ${d.status}`, color: "var(--color-red)" });
      }
    }
    for (const b of bestline) {
      const d = byId.get(b.id);
      events.push({ t: b.t, kind: "info", text: `Fastest lap so far: ${d?.code} ${fmtLap(b.ms / 1000)} on lap ${b.lap}`, color: "var(--color-purple)" });
    }
    let leaderPrev = "";
    for (const tick of ticks) {
      const rows = getTower(tick.t + 1);
      cache = { t: -1e12, rows: [] };
      const lead = data.drivers[rows[0]?.n]?.code;
      if (lead && lead !== leaderPrev && tick.lap > 1) events.push({ t: tick.t, kind: "pass", text: `${lead} leads on lap ${tick.lap}`, color: data.drivers[rows[0].n].color });
      leaderPrev = lead || leaderPrev;
    }
    events.sort((a, b) => b.t - a.t);
    const winnerEnd = Math.min(...data.drivers.filter((d) => d.finished).map((d) => cum[d.id][cum[d.id].length - 1]));

    return {
      title: data.title,
      subtitle: data.subtitle,
      duration: maxT + 20_000,
      outline: data.outline,
      rotation: 0,
      flipY: false,
      startAt: 0,
      lapTicks: ticks,
      bands: [],
      markers,
      getCars,
      getTower,
      getLap: (t) => ({ lap: getTower(t)[0]?.lap ?? 1, total: data.totalLaps }),
      getFlag: (t) => (t >= winnerEnd ? { kind: "CHEQUERED", label: "Chequered flag" } : { kind: "GREEN", label: "Racing" }),
      getFeed: (t) => events.filter((e) => e.t <= t).slice(0, 80),
      ready: () => true,
      note: <>Classic replay: positions are reconstructed from official lap times, so cars move at their average pace through each lap. Safety cars and tyre data aren&apos;t recorded for this era.</>,
    };
  }, [data]);

  return <ReplayShell source={source} />;
}
