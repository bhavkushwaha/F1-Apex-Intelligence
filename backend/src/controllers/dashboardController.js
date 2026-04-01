import { fetchMany } from "../services/openF1Service.js";
import { normalizeRows, resolveBaseline } from "../utils/time.js";
import { withRecentWindow } from "../utils/queryWindow.js";
import { getFallbackDashboard } from "../services/localFallbackService.js";
import { fetchLatestRaceOverview } from "../services/jolpicaService.js";

const average = (values) =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

const sortSessionsAscending = (sessions) =>
  [...sessions].sort((left, right) => new Date(left.date_start).getTime() - new Date(right.date_start).getTime());

const isRaceSession = (session) =>
  /race/i.test(String(session?.session_name || "")) || /race/i.test(String(session?.session_type || ""));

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

const selectHistoricalDefaultSession = (sessions) => {
  const completed = selectLatestCompletedSession(sessions);
  if (completed) {
    return completed;
  }

  return sortSessionsAscending(sessions).at(-1) || null;
};

const selectLatestStartedSession = (sessions) => {
  const now = Date.now();
  const sorted = sortSessionsAscending(sessions);
  const startedSessions = sorted.filter((session) => {
    const start = new Date(session.date_start).getTime();
    return Number.isFinite(start) && start <= now;
  });

  return startedSessions.at(-1) || sorted.at(-1) || null;
};

const selectLatestCompletedRaceSession = (sessions) => {
  const completedRaces = sessions.filter(isRaceSession);
  return selectLatestCompletedSession(completedRaces) || selectLatestCompletedSession(sessions);
};

const buildSessionCatalog = (sessions) => {
  const raceSessions = sessions.filter(isRaceSession);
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

export const getDashboard = async (req, res) => {
  const sessionKey = req.query.session_key || "latest";
  const fallbackDashboard = getFallbackDashboard(sessionKey === "latest" ? undefined : sessionKey);
  const apiFallbackDashboard = sessionKey === "latest" ? await fetchLatestRaceOverview() : null;

  const sessionRequests = sessionKey === "latest" ? getHistoricalSessionRequests() : [{ resource: "sessions", params: { session_key: sessionKey }, ttl: "medium" }];

  const sessionResponses = await fetchMany(sessionRequests);
  const sessions = sessionResponses.flat();

  const session = sessionKey === "latest" ? selectLatestCompletedRaceSession(sessions) : sessions[0];
  if (!session) {
    if (apiFallbackDashboard) {
      return res.json({
        ...apiFallbackDashboard,
        events: fallbackDashboard?.events || [],
        weather: fallbackDashboard?.weather || null,
        telemetry: fallbackDashboard?.telemetry || [],
        topPerformers: fallbackDashboard?.topPerformers || {},
        catalog: fallbackDashboard?.catalog || [],
      });
    }
    if (fallbackDashboard) {
      return res.json(fallbackDashboard);
    }
    return res.status(404).json({ message: "No session available" });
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
  const leaderboard =
    (sessionResult.length
      ? [...sessionResult].sort((left, right) => left.position - right.position)
      : normalizeRows(positions, "date", baseline).reduce((accumulator, entry) => {
          accumulator.set(entry.driver_number, entry);
          return accumulator;
        }, new Map()).values()) || [];
  const leaderboardRows = Array.isArray(leaderboard) ? leaderboard.slice(0, 10) : [...leaderboard].slice(0, 10);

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

  const latestWeather = normalizeRows(weather, "date", baseline).at(-1) || null;

  const topPerformers = {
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
  };

  const response = {
    session,
    drivers,
    leaderboard: leaderboardRows,
    fastestLap,
    events,
    weather: latestWeather,
    telemetry,
    topPerformers,
  };

  const shouldUseFallback =
    !response.leaderboard.length ||
    !response.fastestLap ||
    !response.telemetry.length;

  if (shouldUseFallback && apiFallbackDashboard) {
    return res.json({
      ...apiFallbackDashboard,
      session: response.session,
      events: response.events.length ? response.events : fallbackDashboard?.events || [],
      weather: response.weather || fallbackDashboard?.weather || null,
      telemetry: response.telemetry.length ? response.telemetry : fallbackDashboard?.telemetry || [],
      topPerformers: fallbackDashboard?.topPerformers || response.topPerformers,
      catalog: fallbackDashboard?.catalog || [],
    });
  }

  res.json(shouldUseFallback && fallbackDashboard ? { ...fallbackDashboard, session: response.session } : response);
};

export const getDashboardContext = async (req, res) => {
  const sessionKey = req.query.session_key || "latest";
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
      return res.json({
        session: apiFallbackDashboard.session,
        drivers: apiFallbackDashboard.drivers,
        leaderboard: apiFallbackDashboard.leaderboard,
        catalog: fallbackDashboard?.catalog || [],
      });
    }
    if (fallbackDashboard) {
      return res.json({
        session: fallbackDashboard.session,
        drivers: fallbackDashboard.drivers,
        leaderboard: fallbackDashboard.leaderboard,
        catalog: fallbackDashboard.catalog,
      });
    }
    return res.status(404).json({ message: "No session available" });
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

  const leaderboard = (sessionResult.length
    ? [...sessionResult].sort((left, right) => left.position - right.position)
    : [...fallbackLatestPositions.values()].sort((left, right) => left.position - right.position)
  ).slice(0, 20);

  const response = {
    session,
    drivers,
    leaderboard,
    catalog: buildSessionCatalog(sessions),
  };

  const shouldUseFallback = !response.leaderboard.length || !response.drivers.length;

  if (shouldUseFallback && apiFallbackDashboard) {
    return res.json({
      session: response.session,
      drivers: response.drivers.length ? response.drivers : apiFallbackDashboard.drivers,
      leaderboard: response.leaderboard.length ? response.leaderboard : apiFallbackDashboard.leaderboard,
      catalog: response.catalog.length ? response.catalog : fallbackDashboard?.catalog || [],
    });
  }

  res.json(
    shouldUseFallback && fallbackDashboard
      ? {
          session: response.session,
          drivers: fallbackDashboard.drivers,
          leaderboard: fallbackDashboard.leaderboard,
          catalog: response.catalog.length ? response.catalog : fallbackDashboard.catalog,
        }
      : response
  );
};
