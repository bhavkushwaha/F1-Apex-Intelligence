# Apex · F1 pit wall for fans

A Formula 1 fan site built around **race replays**: watch any race since 2023 back on the circuit map with the cars on their real GPS positions, timing tower, race control, pit stops, tyres, weather and team radio, all in sync. Races from 1996 to 2022 replay too, rebuilt from official lap times.

## What's inside

| Page | What it does |
| --- | --- |
| **Pit wall** (`/`) | The latest race auto-replaying, podium, championship, next race countdown, season form |
| **Race replay** (`/replay`) | Every race and sprint since 2023 with real car positions; classic replays 1996–2022 |
| **Telemetry** (`/telemetry`) | Two laps side by side: speed, gap, throttle, brake, gear by distance, plus a mini-sector dominance map |
| **Standings** (`/standings`) | Drivers and constructors for any season since 1950, with round-by-round points charts |
| **Calendar** (`/calendar`) | Season schedule with session times in your time zone and winners |
| **Race report** (`/race/[season]/[round]`) | Result, qualifying, lap chart, tyre strategy, fastest pit stops, links into the replay |
| **Drivers** (`/drivers`, `/drivers/[id]`) | Current grid and full career stats for any driver in history |
| **History** (`/history`) | Every champion, plus all-time leaders for titles, wins and poles |

Replay keyboard shortcuts: `Space` play/pause, `←/→` 10 s, `Shift+←/→` a lap, `[` `]` speed, `Z` follow camera, `L` labels. Click a car or a row in the tower to follow it.

## Data sources (all free, no keys)

- **[OpenF1](https://openf1.org)**: car positions (~4 Hz), car telemetry, laps, intervals, stints, pit stops, race control, weather, team radio. Historical data from 2023 is free without an account.
- **[Jolpica-F1](https://github.com/jolpica/jolpica-f1)**: the maintained successor to the Ergast API. Results, qualifying, standings, lap times and pit stops back to 1950.
- **[bacinger/f1-circuits](https://github.com/bacinger/f1-circuits)** (MIT): circuit outlines for thumbnails and classic replays.

Both APIs rate-limit bursts, so every answer is cached on disk in `.cache/` (finished sessions for 30 days). The first visit to a race takes a few seconds; after that it's instant.

## Run it

```bash
npm install
npm run dev        # http://localhost:3002
```

Production: `npm run build && npm start` (also port 3002). Deploys to Vercel as-is; there the cache lives in `/tmp`.

Optional environment variables: `OPENF1_BASE_URL`, `JOLPICA_BASE_URL`.

## Stack

Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · TypeScript. No chart or map libraries: the track map is a canvas renderer and the charts are hand-built SVG.

Unofficial fan project. Not associated with the Formula 1 companies.
