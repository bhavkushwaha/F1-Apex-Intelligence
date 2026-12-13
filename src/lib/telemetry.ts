import "server-only";
import { openf1, ttlFor } from "./openf1";
import { getSession } from "./replay";
import { hex } from "./format";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const ms = (iso: string) => new Date(iso).getTime();
const iso = (t: number) => new Date(t).toISOString().slice(0, 23);

export type TelemetryDriver = {
  n: number; code: string; name: string; team: string; color: string;
  best: { lap: number; time: number } | null;
  laps: { lap: number; time: number | null; s1: number | null; s2: number | null; s3: number | null; pitOut: boolean }[];
};

export async function getSessionDrivers(sessionKey: number): Promise<{ session: Row; drivers: TelemetryDriver[] }> {
  const session = await getSession(sessionKey);
  if (!session) throw new Error("Session not found.");
  const ttl = ttlFor(session.date_end);
  const [drivers, laps] = [await openf1<Row>("drivers", { session_key: sessionKey }, ttl), await openf1<Row>("laps", { session_key: sessionKey }, ttl)];
  const out: TelemetryDriver[] = drivers.map((d) => {
    const own = laps.filter((l) => l.driver_number === d.driver_number).sort((a, b) => a.lap_number - b.lap_number);
    const valid = own.filter((l) => l.lap_duration && !l.is_pit_out_lap && l.date_start);
    const best = valid.sort((a, b) => a.lap_duration - b.lap_duration)[0];
    return {
      n: d.driver_number,
      code: d.name_acronym,
      name: String(d.full_name || "").replace(/\b([A-Z])([A-Z]+)\b/g, (_: string, a: string, b: string) => a + b.toLowerCase()),
      team: d.team_name,
      color: hex(d.team_colour),
      best: best ? { lap: best.lap_number, time: best.lap_duration } : null,
      laps: own.map((l) => ({ lap: l.lap_number, time: l.lap_duration ?? null, s1: l.duration_sector_1 ?? null, s2: l.duration_sector_2 ?? null, s3: l.duration_sector_3 ?? null, pitOut: !!l.is_pit_out_lap })),
    };
  });
  out.sort((a, b) => (a.best?.time ?? 1e9) - (b.best?.time ?? 1e9));
  return { session, drivers: out };
}

export type Trace = {
  n: number; lap: number; time: number;
  sectors: [number | null, number | null, number | null];
  // parallel arrays, one entry per car_data sample
  d: number[]; t: number[]; speed: number[]; throttle: number[]; brake: number[]; gear: number[]; rpm: number[]; drs: number[];
  x: number[]; y: number[];
};

/** Car data for one lap, with distance integrated from speed and x/y matched by time. */
export async function getLapTrace(sessionKey: number, driver: number, lapNumber?: number): Promise<Trace> {
  const session = await getSession(sessionKey);
  if (!session) throw new Error("Session not found.");
  const ttl = ttlFor(session.date_end);
  const laps = await openf1<Row>("laps", { session_key: sessionKey }, ttl);
  const own = laps.filter((l) => l.driver_number === driver && l.date_start && l.lap_duration);
  const lap = lapNumber
    ? own.find((l) => l.lap_number === lapNumber)
    : own.filter((l) => !l.is_pit_out_lap).sort((a, b) => a.lap_duration - b.lap_duration)[0];
  if (!lap) throw new Error(`No timed lap for car ${driver}.`);

  const start = ms(lap.date_start);
  const end = start + lap.lap_duration * 1000;
  const window = { session_key: sessionKey, driver_number: driver, "date>=": iso(start), "date<=": iso(end) };
  const car = await openf1<Row>("car_data", window, ttl);
  const loc = await openf1<Row>("location", window, ttl);
  car.sort((a, b) => (a.date < b.date ? -1 : 1));
  loc.sort((a, b) => (a.date < b.date ? -1 : 1));

  const tr: Trace = {
    n: driver, lap: lap.lap_number, time: lap.lap_duration,
    sectors: [lap.duration_sector_1 ?? null, lap.duration_sector_2 ?? null, lap.duration_sector_3 ?? null],
    d: [], t: [], speed: [], throttle: [], brake: [], gear: [], rpm: [], drs: [], x: [], y: [],
  };
  let dist = 0, prevT = start, prevV = car[0]?.speed ?? 0, li = 0;
  for (const c of car) {
    const t = ms(c.date);
    const dt = (t - prevT) / 1000;
    dist += (((prevV + c.speed) / 2) / 3.6) * Math.max(0, dt);
    prevT = t; prevV = c.speed;
    while (li < loc.length - 1 && ms(loc[li + 1].date) <= t) li++;
    const a = loc[li], b = loc[Math.min(li + 1, loc.length - 1)];
    let x = a?.x ?? 0, y = a?.y ?? 0;
    if (a && b && b !== a) {
      const f = Math.min(1, Math.max(0, (t - ms(a.date)) / Math.max(1, ms(b.date) - ms(a.date))));
      x = a.x + (b.x - a.x) * f; y = a.y + (b.y - a.y) * f;
    }
    tr.d.push(Math.round(dist)); tr.t.push((t - start) / 1000);
    tr.speed.push(c.speed); tr.throttle.push(Math.min(100, c.throttle ?? 0)); tr.brake.push(c.brake ? 100 : 0);
    tr.gear.push(c.n_gear ?? 0); tr.rpm.push(c.rpm ?? 0); tr.drs.push(c.drs ?? 0);
    tr.x.push(Math.round(x)); tr.y.push(Math.round(y));
  }
  return tr;
}
