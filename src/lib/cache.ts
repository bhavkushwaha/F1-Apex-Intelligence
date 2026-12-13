import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Two-level cache for upstream API responses.
 * Historical F1 data never changes, so most entries are kept on disk for weeks;
 * that keeps us far below the free tiers' rate limits and makes repeat visits instant.
 */
const CACHE_DIR = process.env.VERCEL
  ? "/tmp/apex-cache"
  : path.join(process.cwd(), ".cache");

type Entry = { expires: number; data: unknown };
const memory = new Map<string, Entry>();
const MEMORY_LIMIT = 400;

const keyFor = (ns: string, url: string) =>
  `${ns}-${createHash("sha1").update(url).digest("hex")}`;

export async function cacheGet<T>(ns: string, url: string): Promise<T | undefined> {
  const key = keyFor(ns, url);
  const hit = memory.get(key);
  if (hit && hit.expires > Date.now()) return hit.data as T;
  try {
    const raw = await readFile(path.join(CACHE_DIR, `${key}.json`), "utf8");
    const entry = JSON.parse(raw) as Entry;
    if (entry.expires > Date.now()) {
      remember(key, entry);
      return entry.data as T;
    }
  } catch {
    /* cache miss */
  }
  return undefined;
}

/** Last known answer even if expired: better than an error when an API is briefly throttling us. */
export async function cacheGetStale<T>(ns: string, url: string): Promise<T | undefined> {
  const key = keyFor(ns, url);
  const hit = memory.get(key);
  if (hit) return hit.data as T;
  try {
    const raw = await readFile(path.join(CACHE_DIR, `${key}.json`), "utf8");
    return (JSON.parse(raw) as Entry).data as T;
  } catch {
    return undefined;
  }
}

export async function cacheSet(ns: string, url: string, data: unknown, ttlSeconds: number) {
  const key = keyFor(ns, url);
  const entry: Entry = { expires: Date.now() + ttlSeconds * 1000, data };
  remember(key, entry);
  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(path.join(CACHE_DIR, `${key}.json`), JSON.stringify(entry));
  } catch {
    /* read-only filesystem: memory cache still works */
  }
}

function remember(key: string, entry: Entry) {
  if (memory.size >= MEMORY_LIMIT) {
    const oldest = memory.keys().next().value;
    if (oldest) memory.delete(oldest);
  }
  memory.set(key, entry);
}

/** A tiny serial queue that spaces upstream calls to respect rate limits. */
export function createThrottle(minGapMs: number, concurrency = 1) {
  let active = 0;
  let last = 0;
  const waiting: Array<() => void> = [];

  const pump = () => {
    if (active >= concurrency || waiting.length === 0) return;
    const wait = Math.max(0, last + minGapMs - Date.now());
    active++;
    setTimeout(() => {
      last = Date.now();
      const next = waiting.shift();
      next?.();
    }, wait);
  };

  return async function run<T>(task: () => Promise<T>): Promise<T> {
    await new Promise<void>((resolve) => {
      waiting.push(resolve);
      pump();
    });
    try {
      return await task();
    } finally {
      active--;
      pump();
    }
  };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
