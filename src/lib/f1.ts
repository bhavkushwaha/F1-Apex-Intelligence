import "server-only";
import { currentYear, jolpica, jolpicaRaces, JTTL, ttlForSeason } from "./jolpica";
import CHAMPIONS from "@/data/champions.json";

export type JDriver = {
  driverId: string; permanentNumber?: string; code?: string; url?: string;
  givenName: string; familyName: string; dateOfBirth?: string; nationality?: string;
};
export type JConstructor = { constructorId: string; name: string; nationality?: string };
export type JCircuit = {
  circuitId: string; circuitName: string;
  Location: { lat: string; long: string; locality: string; country: string };
};
export type JSession = { date: string; time?: string };
export type JResult = {
  number: string; position: string; positionText: string; points: string;
  Driver: JDriver; Constructor: JConstructor; grid: string; laps: string; status: string;
  Time?: { millis?: string; time: string };
  FastestLap?: { rank?: string; lap: string; Time?: { time: string }; AverageSpeed?: { speed: string } };
};
export type JQuali = {
  number: string; position: string; Driver: JDriver; Constructor: JConstructor;
  Q1?: string; Q2?: string; Q3?: string;
};
export type JRace = {
  season: string; round: string; raceName: string; url?: string; Circuit: JCircuit;
  date: string; time?: string;
  FirstPractice?: JSession; SecondPractice?: JSession; ThirdPractice?: JSession;
  Qualifying?: JSession; Sprint?: JSession; SprintQualifying?: JSession; SprintShootout?: JSession;
  Results?: JResult[]; SprintResults?: JResult[]; QualifyingResults?: JQuali[];
  Laps?: { number: string; Timings: { driverId: string; position: string; time: string }[] }[];
  PitStops?: { driverId: string; lap: string; stop: string; time: string; duration: string }[];
};
export type JDriverStanding = {
  position?: string; positionText: string; points: string; wins: string;
  Driver: JDriver; Constructors: JConstructor[];
};
export type JConstructorStanding = {
  position?: string; positionText: string; points: string; wins: string; Constructor: JConstructor;
};

type RaceTable = { RaceTable: { Races: JRace[] } };
type StandingsTable<T> = {
  StandingsTable: { season?: string; round?: string; StandingsLists: (T & { season: string; round: string })[] };
};

export const driverName = (d: JDriver) => `${d.givenName} ${d.familyName}`;

export async function getSchedule(season: number | string) {
  const data = await jolpica<RaceTable>(`${season}/races/`, ttlForSeason(season));
  return data.RaceTable.Races;
}

export async function getSeasonResults(season: number | string) {
  return jolpicaRaces<JRace>(`${season}/results/`, "Results", ttlForSeason(season));
}

export async function getSeasonSprints(season: number | string) {
  if (Number(season) < 2021) return [];
  return jolpicaRaces<JRace>(`${season}/sprint/`, "SprintResults", ttlForSeason(season));
}

export async function getDriverStandings(season: number | string, round?: number | string) {
  const path = round ? `${season}/${round}/driverstandings/` : `${season}/driverstandings/`;
  const data = await jolpica<StandingsTable<{ DriverStandings: JDriverStanding[] }>>(path, ttlForSeason(season));
  const list = data.StandingsTable.StandingsLists[0];
  return { round: list?.round, standings: list?.DriverStandings || [] };
}

export async function getConstructorStandings(season: number | string) {
  if (Number(season) < 1958) return { round: undefined, standings: [] as JConstructorStanding[] };
  const data = await jolpica<StandingsTable<{ ConstructorStandings: JConstructorStanding[] }>>(
    `${season}/constructorstandings/`, ttlForSeason(season));
  const list = data.StandingsTable.StandingsLists[0];
  return { round: list?.round, standings: list?.ConstructorStandings || [] };
}

export async function getRaceResult(season: number | string, round: number | string): Promise<JRace | null> {
  const data = await jolpica<RaceTable>(`${season}/${round}/results/`, ttlForSeason(season));
  return data.RaceTable.Races[0] || null;
}

export async function getQualifying(season: number | string, round: number | string) {
  const data = await jolpica<RaceTable>(`${season}/${round}/qualifying/`, ttlForSeason(season));
  return data.RaceTable.Races[0]?.QualifyingResults || [];
}

export async function getSprint(season: number | string, round: number | string) {
  if (Number(season) < 2021) return [];
  const data = await jolpica<RaceTable>(`${season}/${round}/sprint/`, ttlForSeason(season));
  return data.RaceTable.Races[0]?.SprintResults || [];
}

export async function getPitStops(season: number | string, round: number | string) {
  if (Number(season) < 2011) return [];
  const races = await jolpicaRaces<JRace>(`${season}/${round}/pitstops/`, "PitStops", ttlForSeason(season));
  return races[0]?.PitStops || [];
}

/** Lap-by-lap positions and times. Pages split laps mid-way, so merge by lap number. */
export async function getLaps(season: number | string, round: number | string) {
  if (Number(season) < 1996) return [];
  const races = await jolpicaRaces<JRace>(`${season}/${round}/laps/`, "Laps", ttlForSeason(season));
  const merged = new Map<number, { number: number; Timings: { driverId: string; position: number; time: string }[] }>();
  for (const lap of races[0]?.Laps || []) {
    const n = Number(lap.number);
    if (!merged.has(n)) merged.set(n, { number: n, Timings: [] });
    merged.get(n)!.Timings.push(...lap.Timings.map((t) => ({ ...t, position: Number(t.position) })));
  }
  return [...merged.values()].sort((a, b) => a.number - b.number);
}

export type Champion = {
  season: number; driverId: string; driver: string; constructorId: string; team: string;
  constructorsChampion: { constructorId: string; name: string } | null;
  points?: string; wins?: string; live?: { round: number; of: number };
};

/**
 * Champions. Jolpica can't list standings across seasons in one call, so finished seasons
 * come from a bundled list and only seasons after it are fetched live.
 */
export async function getChampions(): Promise<Champion[]> {
  const out: Champion[] = (CHAMPIONS as Champion[]).map((c) => ({ ...c }));
  const last = out[out.length - 1]?.season ?? 2025;
  for (let season = last + 1; season <= currentYear(); season++) {
    try {
      const [d, c, sched] = await Promise.all([getDriverStandings(season), getConstructorStandings(season), getSchedule(season)]);
      const top = d.standings[0];
      if (!top) continue;
      const round = Number(d.round || 0);
      out.push({
        season,
        driverId: top.Driver.driverId,
        driver: driverName(top.Driver),
        constructorId: top.Constructors[0]?.constructorId || "",
        team: top.Constructors[0]?.name || "",
        constructorsChampion: c.standings[0] ? { constructorId: c.standings[0].Constructor.constructorId, name: c.standings[0].Constructor.name } : null,
        points: top.points,
        wins: top.wins,
        live: round < sched.length ? { round, of: sched.length } : undefined,
      });
    } catch {
      /* the live season is optional */
    }
  }
  return out;
}

/** Every race winner since 1950 (about a dozen pages, cached for a day). */
export async function getAllWinners() {
  return jolpicaRaces<JRace>("results/1/", "Results", 60 * 60 * 24);
}

export async function getAllPoles() {
  return jolpicaRaces<JRace>("qualifying/1/", "QualifyingResults", 60 * 60 * 24);
}

export async function getDriver(driverId: string): Promise<JDriver | null> {
  const data = await jolpica<{ DriverTable: { Drivers: JDriver[] } }>(`drivers/${driverId}/`, JTTL.past);
  return data.DriverTable.Drivers[0] || null;
}

export async function getDriverCareer(driverId: string) {
  const results = await jolpicaRaces<JRace>(`drivers/${driverId}/results/`, "Results", JTTL.current);
  return { results };
}

export async function getSeasons() {
  const data = await jolpica<{ SeasonTable: { Seasons: { season: string }[] } }>("seasons/", JTTL.current, 100);
  return data.SeasonTable.Seasons.map((s) => Number(s.season)).sort((a, b) => b - a);
}

/** Start time of a race weekend's session in ISO (UTC). */
export const sessionIso = (s?: JSession) => (s ? `${s.date}T${s.time || "12:00:00Z"}` : null);
