import "server-only";
import https from "node:https";
import { cacheGet, cacheGetStale, cacheSet, createThrottle, sleep } from "./cache";

/**
 * Plain HTTPS GET on a fresh connection. Jolpica's Cloudflare front can hold a pooled
 * keep-alive connection in a 403 state after a burst; a new connection per request avoids that.
 */
function get(url: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      agent: false,
      headers: { accept: "application/json", "user-agent": "ApexF1/2.0 (fan dashboard)", connection: "close" },
      timeout: 25000,
    }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks).toString("utf8") }));
      res.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
  });
}

const BASE = process.env.JOLPICA_BASE_URL || "https://api.jolpi.ca/ergast/f1";
// Jolpica's free limits: 4 requests a second, 500 an hour, and its Cloudflare front briefly
// answers 403 after bursts. Stay well under that and lean on the disk cache.
const throttle = createThrottle(550);

export const JTTL = { past: 60 * 60 * 24 * 30, current: 60 * 30 };

export const currentYear = () => new Date().getUTCFullYear();
export const ttlForSeason = (season: number | string) =>
  Number(season) < currentYear() ? JTTL.past : JTTL.current;

type MR = { MRData: { total: string; limit: string; offset: string } & Record<string, unknown> };

async function getPage(path: string, limit: number, offset: number, ttl: number): Promise<MR> {
  const sep = path.includes("?") ? "&" : "?";
  const url = `${BASE}/${path.replace(/^\//, "")}${sep}limit=${limit}&offset=${offset}`;
  const cached = await cacheGet<MR>("jol", url);
  if (cached) return cached;
  let lastStatus = 0;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await throttle(() => get(url)).catch(() => null);
    lastStatus = res?.status ?? 0;
    // 429 is the documented limit; 403 is Cloudflare cooling us down after a burst; both pass.
    if (!res || res.status === 429 || res.status === 403 || res.status >= 500) {
      if (attempt < 3) await sleep(1500 * 2 ** attempt);
      continue;
    }
    if (res.status !== 200) break;
    const data = JSON.parse(res.body) as MR;
    await cacheSet("jol", url, data, ttl);
    return data;
  }
  const stale = await cacheGetStale<MR>("jol", url);
  if (stale) return stale;
  throw new Error(lastStatus === 403 || lastStatus === 429
    ? "Jolpica is throttling requests for a moment (it does this after bursts). Reload in a minute."
    : `Jolpica ${path} answered ${lastStatus || "nothing"}.`);
}

/** One page of an Ergast-style resource. */
export async function jolpica<T = MR["MRData"]>(path: string, ttl = JTTL.current, limit = 100): Promise<T> {
  const page = await getPage(path, limit, 0, ttl);
  return page.MRData as T;
}

/**
 * Fetch every page of a race-table resource and merge the per-race arrays.
 * Ergast paginates by inner rows (results/laps), so a race can be split across pages.
 */
export async function jolpicaRaces<R extends { round: string; season: string }>(
  path: string,
  innerKey: string,
  ttl = JTTL.current,
  maxPages = 40,
): Promise<R[]> {
  const limit = 100;
  const first = await getPage(path, limit, 0, ttl);
  const total = Number(first.MRData.total);
  const pages = [first];
  for (let offset = limit, i = 1; offset < total && i < maxPages; offset += limit, i++) {
    pages.push(await getPage(path, limit, offset, ttl));
  }
  const byRound = new Map<string, R>();
  for (const p of pages) {
    const races = ((p.MRData as Record<string, unknown>).RaceTable as { Races: R[] })?.Races || [];
    for (const race of races) {
      const key = `${race.season}-${race.round}`;
      const existing = byRound.get(key) as Record<string, unknown> | undefined;
      if (!existing) {
        byRound.set(key, { ...race });
      } else {
        const add = (race as Record<string, unknown>)[innerKey] as unknown[] | undefined;
        existing[innerKey] = [...((existing[innerKey] as unknown[]) || []), ...(add || [])];
      }
    }
  }
  return [...byRound.values()];
}
