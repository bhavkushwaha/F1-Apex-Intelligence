import axios from "axios";
import { buildCacheKey } from "../utils/cacheKey.js";
import { scheduleRequest } from "./requestScheduler.js";
import { getMemoryCache, setMemoryCache } from "./memoryCache.js";

const api = axios.create({
  baseURL: process.env.OPENF1_BASE_URL || "https://api.openf1.org/v1",
  timeout: 10000,
});

const inflight = new Map();

const ttlMap = {
  short: Number(process.env.CACHE_TTL_SHORT || 5),
  medium: Number(process.env.CACHE_TTL_MEDIUM || 10),
  long: Number(process.env.CACHE_TTL_LONG || 15),
};

const serializeParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
  );

const wait = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const parseRetryAfterMs = (value) => {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return seconds * 1000;
  }

  const dateMs = new Date(value).getTime();
  if (Number.isFinite(dateMs)) {
    return Math.max(0, dateMs - Date.now());
  }

  return null;
};

const requestWithRetry = async (resource, params, attempt = 0) => {
  try {
    const { data } = await api.get(`/${resource}`, {
      params,
    });
    return data;
  } catch (error) {
    const rateLimited = axios.isAxiosError(error) && error.response?.status === 429;
    const tooMuchData =
      axios.isAxiosError(error) &&
      error.response?.status === 422 &&
      typeof error.response?.data?.detail === "string" &&
      error.response.data.detail.includes("too much data");

    if (rateLimited && attempt < 3) {
      const retryAfterHeader = error.response?.headers?.["retry-after"];
      const retryDelay = parseRetryAfterMs(retryAfterHeader) ?? 1250 * (attempt + 1);
      await wait(retryDelay);
      return requestWithRetry(resource, params, attempt + 1);
    }

    if (tooMuchData) {
      error.isTooMuchData = true;
    }

    throw error;
  }
};

export const fetchOpenF1 = async (resource, params = {}, ttl = "short") => {
  const safeParams = serializeParams(params);
  const cacheKey = buildCacheKey(resource, safeParams);
  const cached = getMemoryCache(cacheKey);
  if (cached) {
    return cached;
  }

  if (inflight.has(cacheKey)) {
    return inflight.get(cacheKey);
  }

  const request = scheduleRequest(async () => {
    try {
      const data = await requestWithRetry(resource, safeParams);
      setMemoryCache(cacheKey, data, ttlMap[ttl] || ttlMap.short);
      inflight.delete(cacheKey);
      return data;
    } catch (error) {
      const noResults =
        axios.isAxiosError(error) &&
        error.response?.status === 404 &&
        error.response?.data?.detail === "No results found.";
      const tooMuchData = Boolean(error?.isTooMuchData);

      if (noResults || tooMuchData) {
        const empty = [];
        setMemoryCache(cacheKey, empty, ttlMap[ttl] || ttlMap.short);
        inflight.delete(cacheKey);
        return empty;
      }

      inflight.delete(cacheKey);
      throw error;
    }
  }).catch((error) => {
    inflight.delete(cacheKey);
    throw error;
  });

  inflight.set(cacheKey, request);
  return request;
};

export const fetchMany = async (requests) =>
  Promise.all(
    requests.map(({ resource, params, ttl }) => fetchOpenF1(resource, params, ttl))
  );
