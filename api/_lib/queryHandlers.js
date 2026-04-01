import { fetchMany, fetchOpenF1 } from "./services/openF1Service.js";
import { fetchWithWindowFallback } from "./services/historicalFallbacks.js";
import { fetchLatestRaceOverview } from "./services/jolpicaService.js";
import {
  getFallbackDashboard,
  getFallbackDriverAnalytics,
  getFallbackMeetings,
  getFallbackTelemetry,
} from "./services/localFallbackService.js";
import { normalizeRows, resolveBaseline } from "./utils/time.js";
import { withRecentWindow } from "./utils/queryWindow.js";

const average = (values) =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

const sortSessionsAscending = (sessions) =>
  [...sessions].sort((left, right) => new Date(left.date_start).getTime() - new Date(right.date_start).getTime());

const isRaceSession = (session) =>
  /race/i.test(String(session?.session_name || "")) || /race/i.test(String(session?.session_type || ""));

const isCompleted = (item) => {
  const reference = new Date(item.date_end || item.date_start).getTime();
  return Number.isFinite(reference) && reference <= Date.now();
};

const getHistoricalSessionRequests = () => {
  const currentYear = new Date().getUTCFullYear();
  return [
    { resource: "sessions", params: { year: currentYear }, ttl: "long" },
    { resource: "sessions", params: { year: currentYear - 1 }, ttl: "long" },
  ];
};

const selectLatestCompletedSession = (sessions) => {
  const now = Date.now();
  const sorted = sortSessionsAscending(sessions);
  const completedSessions = sorted.filter((session) => {
    const end = new Date(session.date_end || session.date_start).getTime();
    return Number.isFinite(end) && end <= now;
  });

  return completedSessions.at(-1) || null;
};

const selectLatestCompletedRaceSession = (sessions) => {
  const completedRaces = sessions.filter(isRaceSession);
  return selectLatestCompletedSession(completedRaces) || selectLatestCompletedSession(sessions);
};

const buildSessionCatalog = (sessions) => {
  const raceSessions = sessions.filter(isRaceSession).filter(isCompleted);
  const meetings = new Map();

  raceSessions.forEach((session) => {
    const meetingKey = session.meeting_key;
    if (!meetings.has(meetingKey)) {
      meetings.set(meetingKey, {
        meeting_key: meetingKey,
        meeting_name: session.meeting_name,
        country_name: session.country_name,
        location: session.location,
        date_start: session.date_start,
        sessions: [],
      });
    }

    meetings.get(meetingKey).sessions.push({
      session_key: session.session_key,
      meeting_key: session.meeting_key,
      meeting_name: session.meeting_name,
      session_name: session.session_name,
      session_type: session.session_type,
      date_start: session.date_start,
      date_end: session.date_end,
      country_name: session.country_name,
      location: session.location,
      circuit_short_name: session.circuit_short_name,
    });
  });

  return [...meetings.values()]
    .map((meeting) => ({
      ...meeting,
      sessions: meeting.sessions.sort(
        (left, right) => new Date(left.date_start).getTime() - new Date(right.date_start).getTime()
      ),
    }))
    .sort((left, right) => new Date(right.date_start).getTime() - new Date(left.date_start).getTime());
};

const buildDashboardResponse = async (sessionKey = "latest") => {
  const fallbackDashboard = getFallbackDashboard(sessionKey === "latest" ? undefined : sessionKey);
  const apiFallbackDashboard = sessionKey === "latest" ? await fetchLatestRaceOverview() : null;

  const sessionResponses = await fetchMany(
    sessionKey === "latest" ? getHistoricalSessionRequests() : [{ resource: "sessions", params: { session_key: sessionKey }, ttl: "medium" }]
  );
  const sessions = sessionResponses.flat();
  const session = sessionKey === "latest" ? selectLatestCompletedRaceSession(sessions) : sessions[0];

  if (!session) {
    if (apiFallbackDashboard) {
      return {
        ...apiFallbackDashboard,
        events: fallbackDashboard?.events || [],
        weather: fallbackDashboard?.weather || null,
        telemetry: fallbackDashboard?.telemetry || [],
        topPerformers: fallbackDashboard?.topPerformers || {},
        catalog: fallbackDashboard?.catalog || [],
      };
    }

    return fallbackDashboard;
  }

  const common = { session_key: session.session_key };
  const [sessionResult, positions, laps, raceControl, pitStops, carData, weather, drivers] = await fetchMany([
    { resource: "session_result", params: common, ttl: "long" },
    { resource: "position", params: withRecentWindow(common, session, 10), ttl: "short" },
    { resource: "laps", params: withRecentWindow(common, session, 90, "date_start"), ttl: "short" },
    { resource: "race_control", params: withRecentWindow(common, session, 45), ttl: "short" },
    { resource: "pit", params: withRecentWindow(common, session, 90), ttl: "short" },
    { resource: "car_data", params: withRecentWindow(common, session, 5), ttl: "short" },
    { resource: "weather", params: withRecentWindow(common, session, 30), ttl: "medium" },
    { resource: "drivers", params: common, ttl: "long" },
  ]);

  const baseline = resolveBaseline(positions, laps, raceControl, pitStops, carData, weather);
  const leaderboardSource = sessionResult.length
    ? [...sessionResult].sort((left, right) => left.position - right.position)
    : [...normalizeRows(positions, "date", baseline).reduce((accumulator, entry) => {
        accumulator.set(entry.driver_number, entry);
        return accumulator;
      }, new Map()).values()].sort((left, right) => left.position - right.position);
  const leaderboard = leaderboardSource.slice(0, 10);

  const fastestLap = laps
    .filter((lap) => lap.lap_duration)
    .sort((left, right) => left.lap_duration - right.lap_duration)[0] || null;

  const events = [
    ...raceControl.map((event) => ({ ...event, type: "race_control" })),
    ...pitStops.map((event) => ({ ...event, type: "pit" })),
  ]
    .map((event) => ({
      ...event,
      normalized_timestamp: baseline ? new Date(event.date).getTime() - baseline : null,
    }))
    .sort((left, right) => (right.normalized_timestamp || 0) - (left.normalized_timestamp || 0))
    .slice(0, 12);

  const telemetryByDriver = carData.reduce((accumulator, entry) => {
    const key = entry.driver_number;
    if (!accumulator[key]) {
      accumulator[key] = [];
    }
    accumulator[key].push(entry);
    return accumulator;
  }, {});

  const telemetry = Object.entries(telemetryByDriver)
    .map(([driverNumber, rows]) => ({
      driver_number: Number(driverNumber),
      speed: Math.round(average(rows.map((row) => row.speed || 0))),
      throttle: Math.round(average(rows.map((row) => row.throttle || 0))),
      drs: rows.some((row) => Number(row.drs) > 0),
    }))
    .sort((left, right) => right.speed - left.speed)
    .slice(0, 10);

  const response = {
    session,
    drivers,
    leaderboard,
    fastestLap,
    events,
    weather: normalizeRows(weather, "date", baseline).at(-1) || null,
    telemetry,
    topPerformers: {
      fastestLap,
      bestSector: laps
        .flatMap((lap) =>
          [lap.duration_sector_1, lap.duration_sector_2, lap.duration_sector_3]
            .filter(Boolean)
            .map((value, index) => ({
              driver_number: lap.driver_number,
              sector: index + 1,
              value,
            }))
        )
        .sort((left, right) => left.value - right.value)[0] || null,
      highestSpeed: [...carData].sort((left, right) => (right.speed || 0) - (left.speed || 0))[0] || null,
    },
  };

  const shouldUseFallback = !response.leaderboard.length || !response.fastestLap || !response.telemetry.length;
  if (shouldUseFallback && apiFallbackDashboard) {
    return {
      ...apiFallbackDashboard,
      session: response.session,
      events: response.events.length ? response.events : fallbackDashboard?.events || [],
      weather: response.weather || fallbackDashboard?.weather || null,
      telemetry: response.telemetry.length ? response.telemetry : fallbackDashboard?.telemetry || [],
      topPerformers: fallbackDashboard?.topPerformers || response.topPerformers,
      catalog: fallbackDashboard?.catalog || [],
    };
  }

  return shouldUseFallback && fallbackDashboard ? { ...fallbackDashboard, session: response.session } : response;
};

export const getDashboard = (sessionKey) => buildDashboardResponse(sessionKey);

export const getDashboardContext = async (sessionKey = "latest") => {
  const fallbackDashboard = getFallbackDashboard(sessionKey === "latest" ? undefined : sessionKey);
  const apiFallbackDashboard = sessionKey === "latest" ? await fetchLatestRaceOverview() : null;
  const sessionResponses = await fetchMany(getHistoricalSessionRequests());
  const sessions = sessionResponses.flat();
  const session =
    sessionKey === "latest"
      ? selectLatestCompletedRaceSession(sessions)
      : sessions.find((item) => String(item.session_key) === String(sessionKey)) || null;

  if (!session) {
    if (apiFallbackDashboard) {
      return {
        session: apiFallbackDashboard.session,
        drivers: apiFallbackDashboard.drivers,
        leaderboard: apiFallbackDashboard.leaderboard,
        catalog: fallbackDashboard?.catalog || [],
      };
    }
    return fallbackDashboard
      ? {
          session: fallbackDashboard.session,
          drivers: fallbackDashboard.drivers,
          leaderboard: fallbackDashboard.leaderboard,
          catalog: fallbackDashboard.catalog,
        }
      : null;
  }

  const [sessionResult, positions, drivers] = await fetchMany([
    { resource: "session_result", params: { session_key: session.session_key }, ttl: "long" },
    { resource: "position", params: withRecentWindow({ session_key: session.session_key }, session, 10), ttl: "short" },
    { resource: "drivers", params: { session_key: session.session_key }, ttl: "long" },
  ]);

  const fallbackLatestPositions = new Map();
  normalizeRows(positions, "date", resolveBaseline(positions)).forEach((entry) => {
    fallbackLatestPositions.set(entry.driver_number, entry);
  });

  const response = {
    session,
    drivers,
    leaderboard: (
      sessionResult.length
        ? [...sessionResult].sort((left, right) => left.position - right.position)
        : [...fallbackLatestPositions.values()].sort((left, right) => left.position - right.position)
    ).slice(0, 20),
    catalog: buildSessionCatalog(sessions),
  };

  const shouldUseFallback = !response.leaderboard.length || !response.drivers.length;
  if (shouldUseFallback && apiFallbackDashboard) {
    return {
      session: response.session,
      drivers: response.drivers.length ? response.drivers : apiFallbackDashboard.drivers,
      leaderboard: response.leaderboard.length ? response.leaderboard : apiFallbackDashboard.leaderboard,
      catalog: response.catalog.length ? response.catalog : fallbackDashboard?.catalog || [],
    };
  }

  return shouldUseFallback && fallbackDashboard
    ? {
        session: response.session,
        drivers: fallbackDashboard.drivers,
        leaderboard: fallbackDashboard.leaderboard,
        catalog: response.catalog.length ? response.catalog : fallbackDashboard.catalog,
      }
    : response;
};

const fetchOpenDriver = async (sessionKey, driverNumber) =>
  fetchOpenF1("drivers", { session_key: sessionKey, driver_number: driverNumber }, "medium");

export const getDriverAnalytics = async (sessionKey, primary, compare = null) => {
  const fallback = getFallbackDriverAnalytics(sessionKey, primary, compare);
  const [sessionRows] = await fetchMany([{ resource: "sessions", params: { session_key: sessionKey }, ttl: "medium" }]);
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
    !response.primary?.laps?.length || !response.primary?.telemetry?.length || !response.primary?.intervals?.length;
  return shouldUseFallback && fallback ? fallback : response;
};

const hasTelemetryData = (bundle) => bundle.track.length || bundle.telemetry.length || bundle.radio.length;

const getOrderedDriverNumbers = (sessionResult, drivers, requestedDriverNumber) => {
  const ordered = sessionResult.length
    ? [...sessionResult].sort((left, right) => left.position - right.position).map((row) => row.driver_number)
    : drivers.map((driver) => driver.driver_number);

  return [...new Set([requestedDriverNumber, ...ordered].filter(Boolean))].map(Number).filter(Number.isFinite);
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

export const getTelemetry = async (sessionKey, driverNumber) => {
  const fallbackTelemetry = getFallbackTelemetry(sessionKey, driverNumber);
  const [sessionRows] = await fetchMany([{ resource: "sessions", params: { session_key: sessionKey }, ttl: "medium" }]);
  const session = sessionRows[0];

  if (!session) return fallbackTelemetry;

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

  const shouldUseFallback = !response.track.length && !response.telemetry.length && !response.radio.length;
  return shouldUseFallback && fallbackTelemetry ? fallbackTelemetry : response;
};

export const getMeetings = async () => {
  const currentYear = new Date().getUTCFullYear();
  const [currentYearMeetings, previousYearMeetings] = await fetchMany([
    { resource: "meetings", params: { year: currentYear }, ttl: "long" },
    { resource: "meetings", params: { year: currentYear - 1 }, ttl: "long" },
  ]);
  const now = Date.now();
  const meetings = [...currentYearMeetings, ...previousYearMeetings].filter((meeting) => {
    const start = new Date(meeting.date_start).getTime();
    return Number.isFinite(start) && start <= now;
  });

  return meetings.length
    ? meetings.sort((left, right) => new Date(right.date_start).getTime() - new Date(left.date_start).getTime())
    : getFallbackMeetings();
};

export const getRaceExplorer = async (meetingKey) => {
  const [meetingRows, sessions] = await fetchMany([
    { resource: "meetings", params: { meeting_key: meetingKey }, ttl: "long" },
    { resource: "sessions", params: { meeting_key: meetingKey }, ttl: "medium" },
  ]);

  const completedSessions = sessions
    .filter(isCompleted)
    .sort((left, right) => new Date(left.date_start).getTime() - new Date(right.date_start).getTime());
  const raceSession = completedSessions.find(isRaceSession) || completedSessions.at(-1) || null;

  return {
    meeting: meetingRows[0] || null,
    sessions: completedSessions,
    raceSession,
  };
};

export const getSessionReplay = async (sessionKey) => {
  const [sessionRows] = await fetchMany([{ resource: "sessions", params: { session_key: sessionKey }, ttl: "medium" }]);
  const session = sessionRows[0] || null;
  const [events] = await fetchMany([
    { resource: "race_control", params: withRecentWindow({ session_key: sessionKey }, session, 120), ttl: "short" },
  ]);

  return {
    session,
    events: normalizeRows(events, "date", resolveBaseline(events)),
  };
};
