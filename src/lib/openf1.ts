import "server-only";
import { cacheGet, cacheGetStale, cacheSet, createThrottle, sleep } from "./cache";

const BASE = process.env.OPENF1_BASE_URL || "https://api.openf1.org/v1";
// Free tier: historical data (2023+) without a key. Keep to ~3 requests a second.
const throttle = createThrottle(340);

export type Query = Record<string, string | number | undefined | null>;

/** Long TTL for finished sessions (data is final), short while a weekend is running. */
export const TTL = { final: 60 * 60 * 24 * 30, day: 60 * 60 * 24, hour: 60 * 60, short: 120 };

function buildUrl(resource: string, query: Query) {
  // OpenF1 uses operators inside the key (date>=...), so build the string by hand.
  const parts = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => {
      const m = k.match(/^(.*?)(>=|<=|>|<)$/);
      if (m) return `${encodeURIComponent(m[1])}${m[2]}${encodeURIComponent(String(v))}`;
      return `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`;
    });
  return `${BASE}/${resource}${parts.length ? `?${parts.join("&")}` : ""}`;
}

export async function openf1<T = Record<string, unknown>>(
  resource: string,
  query: Query = {},
  ttl: number = TTL.hour,
): Promise<T[]> {
  const url = buildUrl(resource, query);
  const cached = await cacheGet<T[]>("of1", url);
  if (cached) return cached;

  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await throttle(() =>
      fetch(url, { headers: { accept: "application/json", "user-agent": "ApexF1/2.0 (fan dashboard)" }, cache: "no-store", signal: AbortSignal.timeout(25000) }),
    );
    if (res.status === 429) {
      const retry = Number(res.headers.get("retry-after")) || 1.5 * (attempt + 1);
      await sleep(retry * 1000);
      continue;
    }
    if (res.status === 404) {
      // "No results found." is a normal empty answer.
      await cacheSet("of1", url, [], Math.min(ttl, TTL.hour));
      return [];
    }
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`OpenF1 ${resource} answered ${res.status}: ${body.slice(0, 160)}`);
    }
    const data = (await res.json()) as T[];
    await cacheSet("of1", url, data, ttl);
    return data;
  }
  const stale = await cacheGetStale<T[]>("of1", url);
  if (stale) return stale;
  throw new Error(`OpenF1 ${resource} kept rate-limiting; try again in a minute.`);
}

/** Finished more than 3 hours ago: data is final and can be cached for weeks. */
export const isFinal = (dateEnd?: string | null) =>
  !!dateEnd && Date.now() - new Date(dateEnd).getTime() > 3 * 3600 * 1000;

export const ttlFor = (dateEnd?: string | null) => (isFinal(dateEnd) ? TTL.final : TTL.short);
