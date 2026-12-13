"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmtGap, fmtLap } from "@/lib/format";
import type { ReplayChunk, ReplayMeta } from "@/lib/replay-types";
import { Tyre, tyreColor } from "@/components/ui";
import { ReplayShell, type ReplaySource } from "./ReplayShell";
import { lastAtOrBefore, sampleFlat, type Band, type Car, type FeedItem, type Flag, type Marker, type TowerRow } from "./engine";

type Status = { t: number; kind: Flag["kind"] };

/** Derive flag periods (SC, VSC, red, yellows) from race-control messages. */
function flagTimeline(meta: ReplayMeta, raceStart: number) {
  const states: Status[] = [{ t: -1e9, kind: "PRE" }, { t: raceStart, kind: "GREEN" }];
  const yellows = new Set<string>();
  let neutral: "SC" | "VSC" | "RED" | null = null;
  let finished = false;
  const push = (t: number) => {
    const kind: Flag["kind"] = finished ? "CHEQUERED" : neutral ?? (t < raceStart ? "PRE" : yellows.size ? "YELLOW" : "GREEN");
    if (states[states.length - 1].kind !== kind) states.push({ t, kind });
  };
  for (const c of meta.control) {
    const msg = c.msg.toUpperCase();
    if (c.cat === "SafetyCar") {
      if (msg.includes("VIRTUAL SAFETY CAR DEPLOYED")) neutral = "VSC";
      else if (msg.includes("SAFETY CAR DEPLOYED")) neutral = "SC";
      else if (msg.includes("ENDING") || msg.includes("IN THIS LAP") || msg.includes("WITHDRAWN")) neutral = neutral === "RED" ? "RED" : null;
    }
    if (c.flag === "RED") neutral = "RED";
    if (c.flag === "CHEQUERED") finished = true;
    if (c.scope === "Track" && (c.flag === "GREEN" || c.flag === "CLEAR")) {
      if (neutral === "RED" || neutral === null) neutral = null;
      yellows.clear();
    }
    if (c.scope === "Sector" || c.scope === "Driver") {
      const key = c.msg.match(/SECTOR\s+\d+/i)?.[0] || "x";
      if (c.flag === "YELLOW" || c.flag === "DOUBLE YELLOW") yellows.add(key);
      if (c.flag === "CLEAR" || c.flag === "GREEN") yellows.delete(key);
    }
    push(c.t);
  }
  const bands: Band[] = [];
  for (let i = 0; i < states.length; i++) {
    const s = states[i];
    if (s.kind === "SC" || s.kind === "VSC" || s.kind === "RED") {
      bands.push({ from: s.t, to: states[i + 1]?.t ?? meta.duration, kind: s.kind });
    }
  }
  return { states, bands };
}

const FLAG_LABEL: Record<Flag["kind"], string> = {
  PRE: "Formation", GREEN: "Green flag", YELLOW: "Yellow flag", SC: "Safety car", VSC: "Virtual safety car", RED: "Red flag", CHEQUERED: "Chequered flag",
};

export function ReplayPlayer({ sessionKey, compact = false, autoplay = false, startLap }: { sessionKey: number; compact?: boolean; autoplay?: boolean; startLap?: number }) {
  const [meta, setMeta] = useState<ReplayMeta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const chunks = useRef(new Map<number, ReplayChunk>());
  const pending = useRef(new Set<number>());
  const queue = useRef<number[]>([]);
  const busy = useRef(false);
  const [, bump] = useState(0);

  useEffect(() => {
    let alive = true;
    setMeta(null); setError(null);
    chunks.current.clear(); pending.current.clear(); queue.current = [];
    fetch(`/api/replay/${sessionKey}`)
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error || "Replay data failed to load."); return j as ReplayMeta; })
      .then((m) => alive && setMeta(m))
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [sessionKey]);

  const pump = useCallback(() => {
    if (busy.current) return;
    const i = queue.current.shift();
    if (i == null) return;
    busy.current = true;
    fetch(`/api/replay/${sessionKey}/chunk/${i}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((c: ReplayChunk) => { chunks.current.set(i, c); bump((v) => v + 1); })
      .catch(() => { /* retried on the next prefetch */ })
      .finally(() => { pending.current.delete(i); busy.current = false; setTimeout(pump, 50); });
  }, [sessionKey]);

  const source = useMemo<ReplaySource | null>(() => {
    if (!meta) return null;
    const drivers = new Map(meta.drivers.map((d) => [d.n, d]));
    const chunkMs = meta.chunkMs;

    // lap boundaries per driver
    const lapStartTimes = new Map<number, number[]>(); // per driver: index lap-1 -> start
    for (const [n, laps] of Object.entries(meta.laps)) {
      const arr: number[] = [];
      for (const l of laps) if (l[1] != null) arr[l[0] - 1] = l[1];
      lapStartTimes.set(Number(n), arr);
    }
    const raceStart = Math.min(...Object.values(meta.laps).flatMap((laps) => laps.filter((l) => l[0] === 1 && l[1] != null).map((l) => l[1]!)), 20_000);
    const lapEndOf = (n: number) => {
      const laps = meta.laps[n] || [];
      let end = 0;
      for (const l of laps) if (l[1] != null && l[2] != null) end = Math.max(end, l[1] + l[2] * 1000);
      return end;
    };
    const lastEnd = new Map(meta.drivers.map((d) => [d.n, lapEndOf(d.n)]));
    const resultBy = new Map(meta.result.map((r) => [r.n, r]));

    const ticks: { t: number; lap: number }[] = [];
    for (let lap = 1; lap <= meta.totalLaps; lap++) {
      let best = Infinity;
      for (const arr of lapStartTimes.values()) if (arr[lap - 1] != null && arr[lap - 1] < best) best = arr[lap - 1];
      if (lap === 1) best = Math.min(best, raceStart);
      if (Number.isFinite(best)) ticks.push({ t: best, lap });
    }

    // overall fastest lap as the race progresses
    const completions: { t: number; n: number; time: number }[] = [];
    for (const [n, laps] of Object.entries(meta.laps)) {
      for (const l of laps) if (l[1] != null && l[2] != null && !l[6]) completions.push({ t: l[1] + l[2] * 1000, n: Number(n), time: l[2] });
    }
    completions.sort((a, b) => a.t - b.t);
    const bestline: { t: number; n: number; time: number }[] = [];
    for (const c of completions) if (!bestline.length || c.time < bestline[bestline.length - 1].time) bestline.push(c);

    const positionsBy = new Map<number, { t: number; p: number }[]>();
    for (const p of meta.positions) {
      if (!positionsBy.has(p.n)) positionsBy.set(p.n, []);
      positionsBy.get(p.n)!.push({ t: p.t, p: p.p });
    }
    const gridPos = new Map([...positionsBy].map(([n, arr]) => [n, arr[0]?.p ?? 0]));
    const pitsBy = new Map<number, typeof meta.pits>();
    for (const p of meta.pits) {
      if (!pitsBy.has(p.n)) pitsBy.set(p.n, []);
      pitsBy.get(p.n)!.push(p);
    }
    const { states, bands } = flagTimeline(meta, raceStart);

    const lapAt = (n: number, t: number) => {
      const arr = lapStartTimes.get(n) || [];
      let lap = t >= raceStart ? 1 : 0;
      for (let i = 0; i < arr.length; i++) if (arr[i] != null && arr[i] <= t) lap = i + 1;
      return lap;
    };

    const retiredAt = (n: number, t: number) => {
      const r = resultBy.get(n);
      return !!r && (r.dnf || r.dns) && t > (lastEnd.get(n) || 0) + 8000;
    };

    const getTower = (t: number): TowerRow[] => {
      const finishedLeader = states.findLast?.((s) => s.t <= t)?.kind === "CHEQUERED";
      const rows = meta.drivers.map((d) => {
        const ps = positionsBy.get(d.n) || [];
        const pi = lastAtOrBefore(ps, t, (v) => v.t);
        const pos = pi >= 0 ? ps[pi].p : resultBy.get(d.n)?.pos ?? 99;
        const lap = lapAt(d.n, t);
        const iv = meta.intervals[d.n] || [];
        const ii = lastAtOrBefore(iv, t, (v) => v[0]);
        const gap = ii >= 0 ? iv[ii][1] : null;
        const int = ii >= 0 ? iv[ii][2] : null;
        const stint = meta.stints.find((s) => s.n === d.n && s.from <= Math.max(1, lap) && Math.max(1, lap) <= (s.to ?? 999));
        const pits = (pitsBy.get(d.n) || []).filter((p) => p.t <= t);
        const inPit = (pitsBy.get(d.n) || []).some((p) => t >= p.t && t <= p.t + (p.lane ?? 22) * 1000);
        const laps = meta.laps[d.n] || [];
        const prev = laps.find((l) => l[0] === lap - 1);
        const last = prev && prev[1] != null && prev[2] != null && prev[1] + prev[2] * 1000 <= t ? prev[2] : null;
        const bi = lastAtOrBefore(bestline, t, (v) => v.t);
        const out = retiredAt(d.n, t);
        return {
          n: d.n, pos, code: d.code, name: d.name, team: d.team, color: d.color,
          gap: fmtGap(gap as number | string | null), interval: fmtGap(int as number | string | null), lap,
          tyre: stint?.compound, tyreAge: stint ? stint.age + Math.max(0, Math.max(1, lap) - stint.from) : undefined,
          pits: pits.length, last, fastest: bi >= 0 && bestline[bi].n === d.n,
          status: out ? "DNF" : inPit ? "PIT" : finishedLeader && (lastEnd.get(d.n) || 0) <= t ? "FIN" : null,
          delta: pos < 90 && gridPos.get(d.n) ? (gridPos.get(d.n)! - pos) : 0,
        } satisfies TowerRow;
      });
      rows.sort((a, b) => (a.status === "DNF" ? 1 : 0) - (b.status === "DNF" ? 1 : 0) || a.pos - b.pos);
      rows.forEach((r, i) => { r.pos = i + 1; });
      return rows;
    };

    const getCars = (t: number): Car[] => {
      const chunk = chunks.current.get(Math.floor(t / chunkMs));
      if (!chunk) return lastCars;
      const order = getTowerCached(t);
      const cars: Car[] = [];
      for (const r of order) {
        if (r.status === "DNF") continue;
        const p = sampleFlat(chunk.cars[r.n], t);
        if (p) cars.push({ n: r.n, code: r.code, color: r.color, x: p[0], y: p[1], dim: r.status === "PIT" });
      }
      lastCars = cars;
      return cars;
    };
    let lastCars: Car[] = [];
    let towerCache: { t: number; rows: TowerRow[] } = { t: -1e12, rows: [] };
    const getTowerCached = (t: number) => {
      if (Math.abs(t - towerCache.t) > 400) towerCache = { t, rows: getTower(t) };
      return towerCache.rows;
    };

    const markers: Marker[] = [
      ...meta.pits.map((p) => ({ t: p.t, kind: "pit" as const, color: drivers.get(p.n)?.color, label: `${drivers.get(p.n)?.code} pit stop, lap ${p.lap}` })),
      ...(bestline.length ? [{ t: bestline[bestline.length - 1].t, kind: "fastest" as const, color: "var(--color-purple)", label: `Fastest lap: ${drivers.get(bestline[bestline.length - 1].n)?.code} ${fmtLap(bestline[bestline.length - 1].time)}` }] : []),
    ];

    const getFeed = (t: number): FeedItem[] => {
      const items: FeedItem[] = [];
      for (const c of meta.control) {
        if (c.t > t) break;
        const color = c.flag === "RED" ? "var(--color-red)" : c.flag?.includes("YELLOW") || c.cat === "SafetyCar" ? "var(--color-yellow)" : c.flag === "GREEN" || c.flag === "CLEAR" ? "var(--color-green)" : c.flag === "BLUE" ? "var(--color-blue)" : c.flag === "CHEQUERED" ? "#fff" : undefined;
        if (c.flag === "BLUE") continue; // blue flags are noise in a replay
        items.push({ t: c.t, kind: "control", text: c.msg.charAt(0) + c.msg.slice(1).toLowerCase(), color });
      }
      for (const p of meta.pits) if (p.t <= t) {
        const d = drivers.get(p.n);
        items.push({ t: p.t, kind: "pit", text: `${d?.code} pits on lap ${p.lap}${p.stop ? `, ${p.stop.toFixed(1)} s stationary` : ""}${p.lane ? ` (${p.lane.toFixed(1)} s in the lane)` : ""}`, color: d?.color });
      }
      for (const o of meta.overtakes) if (o.t <= t && o.pos <= 10) {
        items.push({ t: o.t, kind: "pass", text: `${drivers.get(o.by)?.code} passes ${drivers.get(o.on)?.code} for P${o.pos}`, color: drivers.get(o.by)?.color });
      }
      for (const r of meta.radio) if (r.t <= t) {
        items.push({ t: r.t, kind: "radio", text: `Team radio: ${drivers.get(r.n)?.code}`, color: drivers.get(r.n)?.color, url: r.url });
      }
      return items.sort((a, b) => b.t - a.t).slice(0, 80);
    };

    const startT = startLap ? ticks.find((k) => k.lap === startLap)?.t ?? 0 : compact ? Math.max(0, raceStart - 4000) : 0;

    const src: ReplaySource = {
      title: `${meta.meeting} ${meta.year}`,
      subtitle: `${meta.sessionName} · ${meta.circuit}, ${meta.country}`,
      duration: meta.duration,
      outline: meta.track.points,
      rotation: meta.track.rotation,
      startAt: startT,
      lapTicks: ticks,
      bands,
      markers,
      getCars,
      getTower: getTowerCached,
      getLap: (t) => ({ lap: getTowerCached(t)[0]?.lap ?? 0, total: meta.totalLaps }),
      getFlag: (t) => {
        const s = states[lastAtOrBefore(states, t, (v) => v.t)] || states[0];
        return { kind: s.kind, label: FLAG_LABEL[s.kind] };
      },
      getFeed,
      ready: (t) => chunks.current.has(Math.floor(t / chunkMs)),
      buffered: () => [...chunks.current.values()].map((c) => ({ from: c.from, to: c.to })),
      prefetch: (t) => {
        const i = Math.floor(t / chunkMs);
        const maxI = Math.floor(meta.duration / chunkMs);
        // a seek re-prioritises: drop queued chunks far from the playhead
        queue.current = queue.current.filter((q) => q >= i && q <= i + 3);
        for (const k of [i, i + 1, i + 2]) {
          if (k > maxI || chunks.current.has(k) || pending.current.has(k)) continue;
          pending.current.add(k);
          queue.current.push(k);
        }
        // anything dropped from the queue but still marked pending can be asked for again later
        for (const k of [...pending.current]) if (!queue.current.includes(k) && k !== i && (k < i || k > i + 3)) pending.current.delete(k);
        pump();
      },
      side: compact ? undefined : (t) => <SidePanels meta={meta} t={t} lapNow={getTowerCached(t)[0]?.lap ?? 0} />,
      focusCard: (t, n) => {
        const rows = getTowerCached(t);
        const i = rows.findIndex((r) => r.n === n);
        const r = rows[i];
        const d = drivers.get(n);
        if (!r || !d) return null;
        return (
          <div className="panel bg-night/90 p-3 backdrop-blur">
            <div className="flex items-center gap-3">
              {d.headshot && <img src={d.headshot} alt="" className="h-12 w-12 rounded-full object-cover object-top" style={{ background: d.color }} />}
              <div className="min-w-0">
                <div className="truncate font-bold">{d.name}</div>
                <div className="truncate text-xs text-ink-2">{d.team}</div>
              </div>
              <div className="display ml-auto text-3xl font-bold" style={{ fontWeight: 700 }}>P{r.pos}</div>
            </div>
            <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
              <div><dt className="text-mute">Ahead</dt><dd className="num font-semibold">{i > 0 ? `${rows[i - 1].code} ${r.interval}` : "—"}</dd></div>
              <div><dt className="text-mute">Behind</dt><dd className="num font-semibold">{rows[i + 1] ? `${rows[i + 1].code} ${rows[i + 1].interval}` : "—"}</dd></div>
              <div><dt className="text-mute">Last lap</dt><dd className="num font-semibold">{fmtLap(r.last)}</dd></div>
              <div><dt className="text-mute">Tyre</dt><dd className="flex items-center gap-1 font-semibold">{r.tyre ? <><Tyre compound={r.tyre} /> {r.tyreAge} laps</> : "—"}</dd></div>
              <div><dt className="text-mute">Stops</dt><dd className="num font-semibold">{r.pits}</dd></div>
              <div><dt className="text-mute">From grid</dt><dd className="num font-semibold">{r.delta ? (r.delta > 0 ? `+${r.delta}` : r.delta) : "0"}</dd></div>
            </dl>
          </div>
        );
      },
      note: <>Car positions come from OpenF1&apos;s location feed (about 4 samples a second), timing from its lap and interval data. The first load of a race takes a few seconds; after that it&apos;s cached.</>,
    };
    return src;
  }, [meta, pump, compact, startLap]);

  if (error) {
    return (
      <div className="panel p-6">
        <p className="font-semibold">This replay couldn&apos;t load.</p>
        <p className="mt-1 text-sm text-ink-2">{error}</p>
        <button className="btn mt-4" onClick={() => location.reload()}>Try again</button>
      </div>
    );
  }
  if (!source) return <ReplaySkeleton compact={compact} />;
  return <ReplayShell source={source} compact={compact} autoplay={autoplay} />;
}

export function ReplaySkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div className="grid gap-3" aria-busy="true">
      <div className="panel h-[68px] skeleton" />
      <div className={`grid gap-3 ${compact ? "lg:grid-cols-[1fr_300px]" : "xl:grid-cols-[1fr_360px]"}`}>
        <div className={`panel grid place-items-center ${compact ? "h-[380px] sm:h-[460px]" : "h-[560px] xl:h-[640px]"}`}>
          <div className="text-center">
            <svg width="64" height="64" viewBox="0 0 32 32" className="mx-auto animate-pulse" aria-hidden>
              <path d="M5 24 L16 7 L27 24" fill="none" stroke="var(--color-purple)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
            <p className="mt-3 text-sm text-ink-2">Loading timing, laps and race control…</p>
            <p className="mt-1 text-xs text-mute">A race seen for the first time takes about 10 seconds.</p>
          </div>
        </div>
        <div className="panel skeleton h-[300px] xl:h-auto" />
      </div>
    </div>
  );
}

function SidePanels({ meta, t, lapNow }: { meta: ReplayMeta; t: number; lapNow: number }) {
  const w = meta.weather[lastAtOrBefore(meta.weather, t, (v) => v.t)] || meta.weather[0];
  const order = meta.result.slice().sort((a, b) => (a.pos ?? 99) - (b.pos ?? 99)).map((r) => r.n);
  const drivers = new Map(meta.drivers.map((d) => [d.n, d]));
  const total = Math.max(1, meta.totalLaps);
  return (
    <>
      {w && (
        <div className="panel">
          <div className="panel-head"><h2>Weather at the track</h2>{w.rain ? <span className="text-xs font-bold text-blue">Rain</span> : <span className="text-xs font-normal text-mute">Dry</span>}</div>
          <dl className="grid grid-cols-4 gap-3 px-4 py-3 text-sm">
            <div><dt className="text-xs text-mute">Air</dt><dd className="display num text-2xl font-semibold">{w.air?.toFixed(1)}°</dd></div>
            <div><dt className="text-xs text-mute">Track</dt><dd className="display num text-2xl font-semibold">{w.track?.toFixed(1)}°</dd></div>
            <div><dt className="text-xs text-mute">Humidity</dt><dd className="display num text-2xl font-semibold">{Math.round(w.hum)}%</dd></div>
            <div><dt className="text-xs text-mute">Wind</dt><dd className="display num flex items-center gap-1 text-2xl font-semibold">
              {w.wind?.toFixed(1)}<span className="text-sm text-mute">m/s</span>
              <svg width="14" height="14" viewBox="0 0 14 14" style={{ transform: `rotate(${w.windDir + 180}deg)` }} aria-label={`from ${w.windDir}°`}><path d="M7 1l4 10-4-2.5L3 11z" fill="var(--color-ink-2)" /></svg>
            </dd></div>
          </dl>
        </div>
      )}
      <div className="panel">
        <div className="panel-head"><h2>Tyre strategy</h2><span className="text-xs font-normal text-mute">to lap {lapNow || 0} of {total}</span></div>
        <div className="max-h-[300px] overflow-y-auto px-4 py-2 scroll-thin">
          {order.map((n) => {
            const d = drivers.get(n);
            const stints = meta.stints.filter((s) => s.n === n);
            return (
              <div key={n} className="flex items-center gap-2 py-[3px]">
                <span className="w-9 text-xs font-bold" style={{ color: d?.color }}>{d?.code}</span>
                <div className="relative h-3 flex-1 rounded-sm bg-panel-2">
                  {stints.map((s, i) => {
                    const from = s.from - 1, to = Math.min(s.to ?? total, lapNow || 0);
                    if (to <= from) return null;
                    return <div key={i} className="absolute top-0 h-3 rounded-sm" title={`${s.compound}, laps ${s.from}–${s.to}`} style={{ left: `${(from / total) * 100}%`, width: `calc(${((to - from) / total) * 100}% - 2px)`, background: tyreColor(s.compound), opacity: 0.85 }} />;
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
