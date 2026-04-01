import axios from "axios";

const jolpica = axios.create({
  baseURL: "https://api.jolpi.ca/ergast/f1",
  timeout: 10000,
});

export const fetchLatestRaceOverview = async () => {
  try {
    const { data } = await jolpica.get("/current/last/results.json");
    const race = data?.MRData?.RaceTable?.Races?.[0];
    if (!race) return null;

    const results = race.Results || [];
    const drivers = results.map((result, index) => ({
      driver_number: Number(result.Driver.permanentNumber || index + 1),
      full_name: `${result.Driver.givenName} ${result.Driver.familyName}`.trim(),
      name_acronym: result.Driver.code || result.Driver.familyName.slice(0, 3).toUpperCase(),
      team_name: result.Constructor.name,
      team_colour: "FF2E63",
    }));

    const leaderboard = results.slice(0, 10).map((result, index) => ({
      driver_number: Number(result.Driver.permanentNumber || index + 1),
      position: Number(result.position),
      gap_to_leader: index === 0 ? 0 : result.Time?.millis ? Number(result.Time.millis) / 1000 : index * 3.5,
      full_name: `${result.Driver.givenName} ${result.Driver.familyName}`.trim(),
      team_name: result.Constructor.name,
      points: Number(result.points || 0),
    }));

    const fastestLapResult = results.find((result) => result.FastestLap?.rank === "1") || null;

    return {
      session: {
        session_key: 900000,
        meeting_key: 9000,
        meeting_name: race.raceName,
        session_name: "Race",
        session_type: "Race",
        date_start: `${race.date}T12:00:00Z`,
        date_end: `${race.date}T14:00:00Z`,
        country_name: race.Circuit?.Location?.country,
        location: race.Circuit?.circuitName,
        circuit_short_name: race.Circuit?.circuitName,
      },
      drivers,
      leaderboard,
      fastestLap: fastestLapResult
        ? {
            driver_number: Number(fastestLapResult.Driver.permanentNumber || 0),
            lap_duration: fastestLapResult.FastestLap.Time.time,
            full_name: `${fastestLapResult.Driver.givenName} ${fastestLapResult.Driver.familyName}`.trim(),
            team_name: fastestLapResult.Constructor.name,
          }
        : null,
    };
  } catch {
    return null;
  }
};
