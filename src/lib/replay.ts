import "server-only";
import { cacheGet, cacheSet } from "./cache";
import { openf1, ttlFor, TTL } from "./openf1";
import { hex } from "./format";
import type { ReplayChunk, ReplayMeta, RLap } from "./replay-types";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const CHUNK_MS = 120_000;
const ms = (iso?: string | null) => (iso ? new Date(iso).getTime() : NaN);
const owIso = (t: number) => new Date(t).toISOString().slice(0, 23);

export async function getSession(sessionKey: number) {
  const rows = await openf1<Row>("sessions", { session_key: sessionKey }, TTL.hour);
  return rows[0] || null;
}

/** Everything the replay needs except car positions, in one compact payload. */
export async function getReplayMeta(sessionKey: number): Promise<ReplayMeta> {
  const session = await getSession(sessionKey);
  if (!session) throw new Error(`Session ${sessionKey} was not found on OpenF1.`);
  const ttl = ttlFor(session.date_end);

  const cacheKey = `meta-v3-${sessionKey}`;
  const hit = await cacheGet<ReplayMeta>("rep", cacheKey);
  if (hit) return hit;

  const q = { session_key: sessionKey };
  const meeting = (await openf1<Row>("meetings", { meeting_key: session.meeting_key }, TTL.day))[0];
  const drivers = await openf1<Row>("drivers", q, ttl);
  const laps = await openf1<Row>("laps", q, ttl);
  const stints = await openf1<Row>("stints", q, ttl);
  const pits = await openf1<Row>("pit", q, ttl);
  const control = await openf1<Row>("race_control", q, ttl);
  const weather = await openf1<Row>("weather", q, ttl);
  const result = await openf1<Row>("session_result", q, ttl);
  const positions = await openf1<Row>("position", q, ttl);
  const radio = await openf1<Row>("team_radio", q, ttl);
  const intervals = /race|sprint/i.test(session.session_type) && !/qual|shootout/i.test(session.session_name)
    ? await openf1<Row>("intervals", q, ttl) : [];
  const overtakes = await openf1<Row>("overtakes", q, ttl).catch(() => [] as Row[]);

  // --- clock: start just before the first lap begins, end after the last lap completes
  const lapStarts = laps.map((l) => ms(l.date_start)).filter(Number.isFinite);
  const lapEnds = laps
    .filter((l) => l.date_start && l.lap_duration)
    .map((l) => ms(l.date_start) + l.lap_duration * 1000);
  const sessionStart = ms(session.date_start);
  const firstLap = lapStarts.length ? Math.min(...lapStarts) : sessionStart;
  const isRace = intervals.length > 0;
  const t0 = firstLap - (isRace ? 20_000 : 60_000);
  const tEnd = (lapEnds.length ? Math.max(...lapEnds) : ms(session.date_end)) + 45_000;
  const rel = (iso?: string | null) => {
    const v = ms(iso);
    return Number.isFinite(v) ? v - t0 : null;
  };

  // --- drivers
  const seen = new Set<number>();
  const rDrivers = drivers
    .filter((d) => !seen.has(d.driver_number) && seen.add(d.driver_number))
    .map((d) => ({
      n: d.driver_number as number,
      code: (d.name_acronym || String(d.driver_number)) as string,
      name: d.full_name ? String(d.full_name).replace(/\b([A-Z])([A-Z]+)\b/g, (_, a, b) => a + b.toLowerCase()) : `#${d.driver_number}`,
      team: d.team_name || "",
      color: hex(d.team_colour),
      headshot: d.headshot_url || undefined,
    }));

  // teammates share a team colour: tint the second car so both stay readable
  const byColor = new Map<string, number>();
  for (const d of rDrivers) {
    const k = (byColor.get(d.color) || 0) + 1;
    byColor.set(d.color, k);
    if (k === 2) d.color = tint(d.color);
  }

  // --- laps
  const rLaps: Record<number, RLap[]> = {};
  for (const l of laps) {
    (rLaps[l.driver_number] ||= []).push([
      l.lap_number,
      rel(l.date_start),
      l.lap_duration ?? null,
      l.duration_sector_1 ?? null,
      l.duration_sector_2 ?? null,
      l.duration_sector_3 ?? null,
      l.is_pit_out_lap ? 1 : 0,
    ]);
  }
  Object.values(rLaps).forEach((arr) => arr.sort((a, b) => a[0] - b[0]));
  const totalLaps = Math.max(0, ...result.map((r) => r.number_of_laps || 0), ...laps.map((l) => l.lap_number || 0));

  let fastest: ReplayMeta["fastest"] = null;
  for (const l of laps) {
    if (l.lap_duration && !l.is_pit_out_lap && (!fastest || l.lap_duration < fastest.time)) {
      fastest = { n: l.driver_number, lap: l.lap_number, time: l.lap_duration };
    }
  }

  // --- intervals, compacted per driver
  const rIntervals: ReplayMeta["intervals"] = {};
  for (const r of intervals) {
    const t = rel(r.date);
    if (t == null) continue;
    (rIntervals[r.driver_number] ||= []).push([t, r.gap_to_leader ?? null, r.interval ?? null]);
  }
  Object.values(rIntervals).forEach((arr) => arr.sort((a, b) => a[0] - b[0]));

  // --- track outline from a clean, quick lap
  const track = await buildTrack(sessionKey, laps, ttl);

  const meta: ReplayMeta = {
    sessionKey,
    meeting: meeting?.meeting_name || `${session.country_name} Grand Prix`,
    sessionName: session.session_name,
    year: session.year,
    circuit: session.circuit_short_name,
    country: session.country_name,
    dateStart: session.date_start,
    t0,
    duration: tEnd - t0,
    totalLaps,
    chunkMs: CHUNK_MS,
    drivers: rDrivers,
    laps: rLaps,
    stints: stints.map((s) => ({ n: s.driver_number, compound: s.compound || "UNKNOWN", from: s.lap_start, to: s.lap_end, age: s.tyre_age_at_start ?? 0 })),
    pits: pits.map((p) => ({ n: p.driver_number, lap: p.lap_number, t: rel(p.date) ?? 0, lane: p.lane_duration ?? p.pit_duration ?? null, stop: p.stop_duration ?? null })),
    control: control
      .map((c) => ({ t: rel(c.date) ?? 0, lap: c.lap_number ?? null, cat: c.category || "", flag: c.flag || null, msg: c.message || "", scope: c.scope || null, driver: c.driver_number ?? null }))
      .sort((a, b) => a.t - b.t),
    weather: weather.map((w) => ({ t: rel(w.date) ?? 0, air: w.air_temperature, track: w.track_temperature, hum: w.humidity, rain: w.rainfall, wind: w.wind_speed, windDir: w.wind_direction })),
    overtakes: overtakes.map((o) => ({ t: rel(o.date) ?? 0, by: o.overtaking_driver_number, on: o.overtaken_driver_number, pos: o.position })),
    radio: radio.map((r) => ({ t: rel(r.date) ?? 0, n: r.driver_number, url: r.recording_url })).filter((r) => r.url),
    result: result.map((r) => ({
      n: r.driver_number, pos: r.position ?? null, pts: r.points ?? 0, dnf: !!r.dnf, dns: !!r.dns, dsq: !!r.dsq,
      gap: Array.isArray(r.gap_to_leader) ? r.gap_to_leader.at(-1) ?? null : r.gap_to_leader ?? null,
      laps: r.number_of_laps ?? null,
    })),
    positions: positions
      .map((p) => ({ t: rel(p.date) ?? -1, n: p.driver_number, p: p.position }))
      .sort((a, b) => a.t - b.t),
    intervals: rIntervals,
    track,
    fastest,
  };
  await cacheSet("rep", cacheKey, meta, ttl);
  return meta;
}

async function buildTrack(sessionKey: number, laps: Row[], ttl: number): Promise<ReplayMeta["track"]> {
  const candidates = laps
    .filter((l) => l.date_start && l.lap_duration && !l.is_pit_out_lap && l.lap_number > 1)
    .sort((a, b) => a.lap_duration - b.lap_duration)
    .slice(0, 3);
  for (const lap of candidates) {
    const start = ms(lap.date_start);
    const rows = await openf1<Row>("location", {
      session_key: sessionKey,
      driver_number: lap.driver_number,
      "date>": owIso(start),
      "date<": owIso(start + lap.lap_duration * 1000 + 300),
    }, ttl);
    const pts = rows.filter((r) => r.x || r.y).map((r) => [r.x, r.y] as [number, number]);
    if (pts.length > 80) return { points: pts, rotation: bestRotation(pts) };
  }
  return { points: [], rotation: 0 };
}

/** Pick the rotation that lays the circuit out wide (landscape) in the smallest box. */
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

/** Car positions for one 2-minute window, compacted to flat arrays per car. */
export async function getReplayChunk(sessionKey: number, index: number): Promise<ReplayChunk> {
  const meta = await getReplayMeta(sessionKey);
  const key = `chunk-v2-${sessionKey}-${index}`;
  const hit = await cacheGet<ReplayChunk>("rep", key);
  if (hit) return hit;

  const from = index * meta.chunkMs;
  const to = from + meta.chunkMs;
  const rows = await openf1<Row>("location", {
    session_key: sessionKey,
    "date>=": owIso(meta.t0 + from - 1500),
    "date<": owIso(meta.t0 + to + 1500),
  }, TTL.short); // the compact chunk below is what we keep long-term

  const cars: Record<number, number[]> = {};
  const sorted = rows.filter((r) => r.x || r.y).sort((a, b) => (a.date < b.date ? -1 : 1));
  for (const r of sorted) {
    (cars[r.driver_number] ||= []).push(ms(r.date) - meta.t0, r.x, r.y);
  }
  const chunk: ReplayChunk = { i: index, from, to, cars };
  const finalData = Date.now() - (meta.t0 + meta.duration) > 3 * 3600_000;
  await cacheSet("rep", key, chunk, finalData ? TTL.final : TTL.short);
  return chunk;
}

/** Race sessions with OpenF1 data, newest first. */
export async function listSessions(year: number) {
  const now = Date.now();
  const rows = await openf1<Row>("sessions", { year }, year < new Date().getUTCFullYear() ? TTL.final : TTL.hour);
  return rows
    .filter((s) => !s.is_cancelled && ms(s.date_end) < now)
    .map((s) => ({
      session_key: s.session_key as number,
      meeting_key: s.meeting_key as number,
      session_name: s.session_name as string,
      session_type: s.session_type as string,
      date_start: s.date_start as string,
      date_end: s.date_end as string,
      country_name: s.country_name as string,
      country_code: s.country_code as string,
      location: s.location as string,
      circuit_short_name: s.circuit_short_name as string,
      year: s.year as number,
    }));
}

export async function listMeetings(year: number) {
  const rows = await openf1<Row>("meetings", { year }, year < new Date().getUTCFullYear() ? TTL.final : TTL.hour);
  return rows.map((m) => ({
    meeting_key: m.meeting_key as number,
    meeting_name: m.meeting_name as string,
    meeting_official_name: m.meeting_official_name as string | undefined,
    country_name: m.country_name as string,
    location: m.location as string,
    circuit_short_name: m.circuit_short_name as string,
    date_start: m.date_start as string,
  }));
}

function tint(color: string) {
  const c = color.replace("#", "");
  const mix = (i: number) => {
    const v = parseInt(c.slice(i, i + 2), 16);
    return Math.round(v + (255 - v) * 0.45).toString(16).padStart(2, "0");
  };
  return `#${mix(0)}${mix(2)}${mix(4)}`;
}
