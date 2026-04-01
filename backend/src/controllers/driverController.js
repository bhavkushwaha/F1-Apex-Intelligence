import { fetchMany, fetchOpenF1 } from "../services/openF1Service.js";
import { normalizeRows, resolveBaseline } from "../utils/time.js";
import { fetchWithWindowFallback } from "../services/historicalFallbacks.js";
import { getFallbackDriverAnalytics } from "../services/localFallbackService.js";

export const getDriverAnalytics = async (req, res) => {
  const primary = req.params.id;
  const compare = req.query.compare || null;
  const sessionKey = req.query.session_key;
  const fallback = getFallbackDriverAnalytics(sessionKey, primary, compare);

  if (!sessionKey) {
    return res.status(400).json({ message: "session_key query parameter is required" });
  }

  const [sessionRows] = await fetchMany([
    { resource: "sessions", params: { session_key: sessionKey }, ttl: "medium" },
  ]);
  const session = sessionRows[0];

  const driverNumbers = [primary, compare].filter(Boolean);
  const payload = {};

  for (const driverNumber of driverNumbers) {
    const [driverRows, laps, telemetry, intervals] = await Promise.all([
      fetchOpenDriver(sessionKey, driverNumber),
      fetchOpenF1("laps", { session_key: sessionKey, driver_number: driverNumber }, "medium"),
      fetchWithWindowFallback({
        resource: "car_data",
        baseParams: { session_key: sessionKey, driver_number: driverNumber },
        session,
        minutesList: [12, 30, 60, 120, 180],
      }),
      fetchWithWindowFallback({
        resource: "intervals",
        baseParams: { session_key: sessionKey, driver_number: driverNumber },
        session,
        minutesList: [15, 45, 90, 180],
      }),
    ]);
    const baseline = resolveBaseline(laps, telemetry, intervals);
    payload[driverNumber] = {
      driver: driverRows[0] || null,
      laps: normalizeRows(laps, "date_start", baseline),
      telemetry: normalizeRows(telemetry, "date", baseline),
      intervals: normalizeRows(intervals, "date", baseline),
    };
  }

  const response = {
    primary: payload[primary],
    comparison: compare ? payload[compare] : null,
  };

  const shouldUseFallback =
    !response.primary?.laps?.length ||
    !response.primary?.telemetry?.length ||
    !response.primary?.intervals?.length;

  res.json(shouldUseFallback && fallback ? fallback : response);
};

const fetchOpenDriver = (sessionKey, driverNumber) =>
  fetchMany([
    { resource: "drivers", params: { session_key: sessionKey, driver_number: driverNumber }, ttl: "medium" },
  ]).then(([rows]) => rows);
