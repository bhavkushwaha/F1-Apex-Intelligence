import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const fallbackData = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "data", "fallbackRaceData.json"), "utf8")
);

const fallbackRaces = [...fallbackData.races].sort(
  (left, right) => new Date(right.date_start).getTime() - new Date(left.date_start).getTime()
);

const driverMap = new Map(fallbackData.drivers.map((driver) => [driver.driver_number, driver]));

const enrichLeaderboard = (race) =>
  race.leaderboard.map((row) => ({
    ...driverMap.get(row.driver_number),
    ...row,
  }));

const buildCatalog = () =>
  fallbackRaces.map((race) => ({
    meeting_key: race.meeting_key,
    meeting_name: race.meeting_name,
    country_name: race.country_name,
    location: race.location,
    date_start: race.date_start,
    sessions: [
      {
        session_key: race.session_key,
        meeting_key: race.meeting_key,
        meeting_name: race.meeting_name,
        session_name: race.session_name,
        session_type: race.session_type,
        date_start: race.date_start,
        date_end: race.date_end,
        country_name: race.country_name,
        location: race.location,
        circuit_short_name: race.circuit_short_name,
      },
    ],
  }));

const buildTelemetrySeries = (driverNumber) =>
  Array.from({ length: 18 }, (_, index) => ({
    normalized_timestamp: index * 14,
    speed: 248 + ((driverNumber * 7 + index * 5) % 82),
    throttle: 54 + ((driverNumber * 5 + index * 6) % 46),
    brake: (driverNumber + index) % 5 === 0 ? 24 : 0,
    n_gear: 4 + ((driverNumber + index) % 5),
    drs: index % 4 === 0 ? 1 : 0,
    date: new Date(Date.UTC(2025, 11, 7, 13, index, 0)).toISOString(),
  }));

const buildTrackSeries = (driverNumber) =>
  Array.from({ length: 20 }, (_, index) => ({
    driver_number: driverNumber,
    x: 36 + index * 11 + (driverNumber % 4) * 2,
    y: 48 + ((index * 17 + driverNumber) % 140),
    normalized_timestamp: index * 12,
    date: new Date(Date.UTC(2025, 11, 7, 13, index, 0)).toISOString(),
  }));

const buildLapSeries = (race, driverNumber) => {
  const result = enrichLeaderboard(race).find((item) => item.driver_number === driverNumber);
  const positionOffset = result?.position || 10;
  const baseLap = Number(race.fastestLap?.lap_duration || 85.0) + positionOffset * 0.12;

  return Array.from({ length: 10 }, (_, index) => ({
    lap_number: index + 1,
    lap_duration: Number((baseLap + (index % 3) * 0.14 + (driverNumber % 5) * 0.03).toFixed(3)),
    normalized_timestamp: index * 90,
    date_start: new Date(Date.UTC(2025, 11, 7, 13, index * 2, 0)).toISOString(),
  }));
};

const buildIntervalSeries = (race, driverNumber) => {
  const result = enrichLeaderboard(race).find((item) => item.driver_number === driverNumber);
  const baseGap = Number(result?.gap_to_leader || 0);
  return Array.from({ length: 10 }, (_, index) => ({
    gap_to_leader: Number((Math.max(0, baseGap - 0.8 + index * 0.18)).toFixed(3)),
    interval: Number((0.5 + ((driverNumber + index) % 6) * 0.12).toFixed(3)),
    normalized_timestamp: index * 90,
    date: new Date(Date.UTC(2025, 11, 7, 13, index * 2, 0)).toISOString(),
  }));
};

const buildRadioSeries = (driverNumber) => [
  {
    recording_url: `Archived team radio clip for Driver #${driverNumber}`,
    normalized_timestamp: 120,
    date: new Date(Date.UTC(2025, 11, 7, 13, 18, 0)).toISOString(),
  },
  {
    recording_url: `Strategy update clip for Driver #${driverNumber}`,
    normalized_timestamp: 430,
    date: new Date(Date.UTC(2025, 11, 7, 13, 43, 0)).toISOString(),
  },
];

const buildWeatherSeries = (race) =>
  Array.from({ length: 4 }, (_, index) => ({
    ...race.weather,
    normalized_timestamp: index * 300,
    date: new Date(Date.UTC(2025, 11, 7, 13, index * 12, 0)).toISOString(),
  }));

export const getFallbackRace = (sessionKey) =>
  sessionKey
    ? fallbackRaces.find((race) => String(race.session_key) === String(sessionKey)) || null
    : fallbackRaces[0] || null;

export const getFallbackDashboard = (sessionKey) => {
  const race = getFallbackRace(sessionKey);
  if (!race) return null;

  const leaderboard = enrichLeaderboard(race);
  const fastestLapDriver = leaderboard.find((row) => row.driver_number === race.fastestLap.driver_number) || null;

  return {
    session: {
      session_key: race.session_key,
      meeting_key: race.meeting_key,
      meeting_name: race.meeting_name,
      session_name: race.session_name,
      session_type: race.session_type,
      date_start: race.date_start,
      date_end: race.date_end,
      country_name: race.country_name,
      location: race.location,
      circuit_short_name: race.circuit_short_name,
    },
    drivers: fallbackData.drivers,
    leaderboard,
    fastestLap: {
      ...race.fastestLap,
      full_name: fastestLapDriver?.full_name,
      team_name: fastestLapDriver?.team_name,
    },
    events: race.events,
    weather: race.weather,
    telemetry: race.telemetry,
    topPerformers: {
      fastestLap: {
        ...race.fastestLap,
        full_name: fastestLapDriver?.full_name,
      },
      bestSector: {
        driver_number: race.fastestLap.driver_number,
        sector: 2,
        value: Number((race.fastestLap.lap_duration / 3).toFixed(3)),
      },
      highestSpeed: race.telemetry[0],
    },
    catalog: buildCatalog(),
  };
};

export const getFallbackDriverAnalytics = (sessionKey, driverNumber, compareDriverNumber) => {
  const race = getFallbackRace(sessionKey);
  if (!race) return null;

  const buildPayload = (number) => ({
    driver: driverMap.get(Number(number)) || null,
    laps: buildLapSeries(race, Number(number)),
    telemetry: buildTelemetrySeries(Number(number)),
    intervals: buildIntervalSeries(race, Number(number)),
  });

  return {
    primary: buildPayload(driverNumber),
    comparison: compareDriverNumber ? buildPayload(compareDriverNumber) : null,
  };
};

export const getFallbackTelemetry = (sessionKey, driverNumber) => {
  const race = getFallbackRace(sessionKey);
  if (!race) return null;

  return {
    requested_driver_number: Number(driverNumber),
    resolved_driver_number: Number(driverNumber),
    fallback_applied: false,
    track: buildTrackSeries(Number(driverNumber)),
    telemetry: buildTelemetrySeries(Number(driverNumber)),
    radio: buildRadioSeries(Number(driverNumber)),
    weather: buildWeatherSeries(race),
  };
};

export const getFallbackMeetings = () => buildCatalog();
