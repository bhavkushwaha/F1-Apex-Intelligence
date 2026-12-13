/** Wire format for the replay. Times are milliseconds relative to `t0`. */
export type RDriver = { n: number; code: string; name: string; team: string; color: string; headshot?: string };
export type RLap = [lap: number, start: number | null, duration: number | null, s1: number | null, s2: number | null, s3: number | null, pitOut: 0 | 1];
export type RStint = { n: number; compound: string; from: number; to: number; age: number };
export type RPit = { n: number; lap: number; t: number; lane: number | null; stop: number | null };
export type RControl = { t: number; lap: number | null; cat: string; flag: string | null; msg: string; scope: string | null; driver: number | null };
export type RWeather = { t: number; air: number; track: number; hum: number; rain: number; wind: number; windDir: number };
export type ROvertake = { t: number; by: number; on: number; pos: number };
export type RRadio = { t: number; n: number; url: string };
export type RResult = { n: number; pos: number | null; pts: number; dnf: boolean; dns: boolean; dsq: boolean; gap: number | string | null; laps: number | null };

export type ReplayMeta = {
  sessionKey: number;
  meeting: string;
  sessionName: string;
  year: number;
  circuit: string;
  country: string;
  dateStart: string;
  t0: number; // epoch ms the replay clock starts at
  duration: number; // ms
  totalLaps: number;
  chunkMs: number;
  drivers: RDriver[];
  laps: Record<number, RLap[]>;
  stints: RStint[];
  pits: RPit[];
  control: RControl[];
  weather: RWeather[];
  overtakes: ROvertake[];
  radio: RRadio[];
  result: RResult[];
  positions: { t: number; n: number; p: number }[];
  intervals: Record<number, [t: number, gap: number | string | null, interval: number | string | null][]>;
  track: { points: [number, number][]; rotation: number };
  fastest: { n: number; lap: number; time: number } | null;
};

/** One chunk of car positions: per driver a flat [t, x, y, t, x, y, ...] array. */
export type ReplayChunk = { i: number; from: number; to: number; cars: Record<number, number[]> };
