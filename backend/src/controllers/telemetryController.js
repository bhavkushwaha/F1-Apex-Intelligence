import { fetchMany } from "../services/openF1Service.js";
import { normalizeRows, resolveBaseline } from "../utils/time.js";
import { fetchWithWindowFallback } from "../services/historicalFallbacks.js";
import { getFallbackTelemetry } from "../services/localFallbackService.js";

const hasTelemetryData = (bundle) =>
  bundle.track.length || bundle.telemetry.length || bundle.radio.length;

const getOrderedDriverNumbers = (sessionResult, drivers, requestedDriverNumber) => {
  const ordered = sessionResult.length
    ? [...sessionResult].sort((left, right) => left.position - right.position).map((row) => row.driver_number)
    : drivers.map((driver) => driver.driver_number);

  const unique = [...new Set([requestedDriverNumber, ...ordered].filter(Boolean))];
  return unique.map(Number).filter((value) => Number.isFinite(value));
};

const fetchDriverTelemetryBundle = async (sessionKey, session, driverNumber) => {
  const [location, carData, teamRadio, weather] = await Promise.all([
    fetchWithWindowFallback({
      resource: "location",
      baseParams: { session_key: sessionKey, driver_number: driverNumber },
      session,
      minutesList: [12, 30, 60, 120, 180],
    }),
    fetchWithWindowFallback({
      resource: "car_data",
      baseParams: { session_key: sessionKey, driver_number: driverNumber },
      session,
      minutesList: [12, 30, 60, 120, 180],
    }),
    fetchWithWindowFallback({
      resource: "team_radio",
      baseParams: { session_key: sessionKey, driver_number: driverNumber },
      session,
      minutesList: [30, 60, 120, 180],
    }),
    fetchWithWindowFallback({
      resource: "weather",
      baseParams: { session_key: sessionKey },
      session,
      minutesList: [30, 60, 120, 180],
      ttl: "medium",
    }),
  ]);

  return {
    driverNumber,
    track: location,
    telemetry: carData,
    radio: teamRadio,
    weather,
  };
};

export const getLiveTelemetry = async (req, res) => {
  const sessionKey = req.query.session_key;
  const driverNumber = req.query.driver_number;
  const fallbackTelemetry = getFallbackTelemetry(sessionKey, driverNumber);

  if (!sessionKey) {
    return res.status(400).json({ message: "session_key query parameter is required" });
  }

  const [sessionRows] = await fetchMany([
    { resource: "sessions", params: { session_key: sessionKey }, ttl: "medium" },
  ]);
  const session = sessionRows[0];

  const [drivers, sessionResult] = await fetchMany([
    { resource: "drivers", params: { session_key: sessionKey }, ttl: "long" },
    { resource: "session_result", params: { session_key: sessionKey }, ttl: "long" },
  ]);

  const requestedDriverNumber = Number(driverNumber);
  let bundle = await fetchDriverTelemetryBundle(sessionKey, session, requestedDriverNumber);
  let fallbackApplied = false;

  if (!hasTelemetryData(bundle)) {
    const candidates = getOrderedDriverNumbers(sessionResult, drivers, requestedDriverNumber).filter(
      (candidate) => candidate !== requestedDriverNumber
    );

    for (const candidate of candidates.slice(0, 8)) {
      const candidateBundle = await fetchDriverTelemetryBundle(sessionKey, session, candidate);
      if (hasTelemetryData(candidateBundle)) {
        bundle = candidateBundle;
        fallbackApplied = true;
        break;
      }
    }
  }

  const baseline = resolveBaseline(bundle.track, bundle.telemetry, bundle.radio, bundle.weather);

  const response = {
    requested_driver_number: requestedDriverNumber,
    resolved_driver_number: bundle.driverNumber,
    fallback_applied: fallbackApplied,
    track: normalizeRows(bundle.track, "date", baseline),
    telemetry: normalizeRows(bundle.telemetry, "date", baseline),
    radio: normalizeRows(bundle.radio, "date", baseline),
    weather: normalizeRows(bundle.weather, "date", baseline),
  };

  const shouldUseFallback =
    !response.track.length &&
    !response.telemetry.length &&
    !response.radio.length;

  res.json(shouldUseFallback && fallbackTelemetry ? fallbackTelemetry : response);
};
