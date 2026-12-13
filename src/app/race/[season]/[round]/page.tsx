import Link from "next/link";
import type { Metadata } from "next";
import { getLaps, getPitStops, getQualifying, getRaceResult, getSprint, type JResult } from "@/lib/f1";
import { listSessions } from "@/lib/replay";
import { openf1, ttlFor } from "@/lib/openf1";
import { outlineForJolpica } from "@/lib/circuits";
import { teamColor } from "@/lib/teams";
import { fmtDate, hex, parseLap } from "@/lib/format";
import { Panel, SourceError, Stat, tyreColor } from "@/components/ui";
import { CircuitThumb } from "@/components/f1/CircuitThumb";
import { LineChart, type Series } from "@/components/f1/LineChart";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ season: string; round: string }> }): Promise<Metadata> {
  const { season, round } = await params;
  return { title: `${season} round ${round}` };
}

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export default async function RacePage({ params }: { params: Promise<{ season: string; round: string }> }) {
  const { season, round } = await params;
  const yr = Number(season);
  let race: Awaited<ReturnType<typeof getRaceResult>> = null;
  let error: string | null = null;
  try {
    race = await getRaceResult(season, round);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  if (error || !race) {
    return <SourceError message={error || "This race hasn't been run yet, or isn't in the archive."} />;
  }
  const [quali, sprint, laps, pits] = await Promise.all([
    getQualifying(season, round).catch(() => []),
    getSprint(season, round).catch(() => []),
    getLaps(season, round).catch(() => []),
    getPitStops(season, round).catch(() => []),
  ]);

  // OpenF1 session for the same weekend (2023+)
  let sessionKey: number | null = null;
  let stints: Row[] = [], ofDrivers: Row[] = [];
  if (yr >= 2023) {
    try {
      const sessions = await listSessions(yr);
      const s = sessions.find((x) => x.session_name === "Race" && x.date_start.slice(0, 10) === race!.date)
        || sessions.find((x) => x.session_name === "Race" && Math.abs(new Date(x.date_start).getTime() - new Date(race!.date).getTime()) < 2 * 86400_000);
      if (s) {
        sessionKey = s.session_key;
        const ttl = ttlFor(s.date_end);
        [stints, ofDrivers] = [await openf1<Row>("stints", { session_key: s.session_key }, ttl), await openf1<Row>("drivers", { session_key: s.session_key }, ttl)];
      }
    } catch { /* optional enrichment */ }
  }

  const results = race.Results || [];
  const winner = results[0];
  const fastest = results.find((r) => r.FastestLap?.rank === "1");
  const gainer = results.filter((r) => Number(r.grid) > 0).map((r) => ({ r, g: Number(r.grid) - Number(r.position) })).sort((a, b) => b.g - a.g)[0];
  const finishers = results.filter((r) => r.status === "Finished" || r.status.startsWith("+") || r.status === "Lapped").length;
  const color = (r: JResult) => `#${teamColor(r.Constructor.constructorId)}`;

  // lap chart
  const idToResult = new Map(results.map((r) => [r.Driver.driverId, r]));
  const seenTeam = new Map<string, number>();
  const lapSeries: Series[] = results.map((r) => {
    const k = (seenTeam.get(r.Constructor.constructorId) || 0) + 1;
    seenTeam.set(r.Constructor.constructorId, k);
    const values: (number | null)[] = [Number(r.grid) || null];
    for (const lap of laps) values.push(lap.Timings.find((t) => t.driverId === r.Driver.driverId)?.position ?? null);
    return { id: r.Driver.driverId, label: r.Driver.code || r.Driver.familyName.slice(0, 3).toUpperCase(), color: color(r), dashed: k > 1, values };
  });

  const replayHref = sessionKey ? `/replay/${sessionKey}` : yr >= 1996 && laps.length ? `/replay/classic/${season}/${round}` : null;
  const totalLaps = Number(winner?.laps || laps.length);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-5 border-b border-line pb-4">
        <CircuitThumb outline={outlineForJolpica(race.Circuit.circuitId)} size={88} color="var(--color-purple)" />
        <div className="min-w-0 flex-1">
          <div className="text-sm text-ink-2">
            <Link href={`/calendar?season=${season}`} className="hover:text-ink">{season} season</Link> · Round {round} · {fmtDate(race.date)}
          </div>
          <h1 className="display text-4xl font-bold sm:text-5xl" style={{ fontWeight: 700 }}>{race.raceName}</h1>
          <div className="text-sm text-mute">{race.Circuit.circuitName}, {race.Circuit.Location.locality}, {race.Circuit.Location.country}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          {replayHref && <Link href={replayHref} className="btn">Watch the replay</Link>}
          {sessionKey && <Link href={`/telemetry?session=${sessionKey}`} className="btn btn-ghost">Compare telemetry</Link>}
          <Link href={`/race/${season}/${Number(round) - 1}`} className={`btn btn-ghost ${Number(round) <= 1 ? "pointer-events-none opacity-40" : ""}`} aria-label="Previous round">‹</Link>
          <Link href={`/race/${season}/${Number(round) + 1}`} className="btn btn-ghost" aria-label="Next round">›</Link>
        </div>
      </div>

      <div className="panel grid grid-cols-2 gap-5 p-4 md:grid-cols-5">
        <Stat label="Winner" value={winner ? winner.Driver.familyName : "—"} sub={winner ? `${winner.Constructor.name}, from P${winner.grid}` : undefined} />
        <Stat label="Race time" value={winner?.Time?.time || "—"} sub={`${totalLaps} laps`} />
        <Stat label="Fastest lap" value={fastest?.FastestLap?.Time?.time || "—"} sub={fastest ? `${fastest.Driver.familyName}, lap ${fastest.FastestLap?.lap}` : "not recorded"} />
        <Stat label="Biggest climb" value={gainer && gainer.g > 0 ? `+${gainer.g}` : "—"} sub={gainer && gainer.g > 0 ? `${gainer.r.Driver.familyName}, P${gainer.r.grid} to P${gainer.r.position}` : undefined} />
        <Stat label="Finishers" value={`${finishers}/${results.length}`} sub={pits.length ? `${pits.length} pit stops` : undefined} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
        <Panel title="Race result">
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Pos</th><th>Driver</th><th>Team</th><th className="r">Grid</th><th className="r">+/−</th><th className="r">Laps</th><th className="r">Time / status</th><th className="r">Pts</th></tr></thead>
              <tbody>
                {results.map((r) => {
                  const g = Number(r.grid) ? Number(r.grid) - Number(r.position) : 0;
                  return (
                    <tr key={r.Driver.driverId}>
                      <td className="display text-lg font-bold text-ink-2" style={{ fontWeight: 700 }}>{r.positionText}</td>
                      <td>
                        <Link href={`/drivers/${r.Driver.driverId}`} className="inline-flex items-center gap-2 hover:underline">
                          <span className="stripe" style={{ background: color(r) }} />
                          <span className="font-semibold">{r.Driver.givenName} {r.Driver.familyName}</span>
                          {r.FastestLap?.rank === "1" && <span className="rounded bg-purple/20 px-1.5 text-[10px] font-bold text-purple" title="Fastest lap">FL</span>}
                        </Link>
                      </td>
                      <td className="text-ink-2">{r.Constructor.name}</td>
                      <td className="r num">{r.grid === "0" ? "PL" : r.grid}</td>
                      <td className="r num text-xs" style={{ color: g > 0 ? "var(--color-green)" : g < 0 ? "var(--color-red)" : "var(--color-mute)" }}>{g > 0 ? `+${g}` : g < 0 ? g : "–"}</td>
                      <td className="r num">{r.laps}</td>
                      <td className="r num text-ink-2">{r.Time?.time || r.status}</td>
                      <td className="r num font-bold">{r.points !== "0" ? r.points : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="grid content-start gap-4">
          {quali.length > 0 && (
            <Panel title="Qualifying">
              <div className="max-h-[420px] overflow-auto scroll-thin">
                <table className="tbl">
                  <thead><tr><th>Pos</th><th>Driver</th><th className="r">Q1</th><th className="r">Q2</th><th className="r">Q3</th></tr></thead>
                  <tbody>
                    {quali.map((q) => {
                      const best = (k: "Q1" | "Q2" | "Q3") => {
                        const all = quali.map((x) => parseLap(x[k])).filter((v): v is number => v != null);
                        return all.length && parseLap(q[k]) === Math.min(...all);
                      };
                      return (
                        <tr key={q.Driver.driverId}>
                          <td className="num font-bold text-ink-2">{q.position}</td>
                          <td><span className="inline-flex items-center gap-2"><span className="stripe" style={{ background: `#${teamColor(q.Constructor.constructorId)}` }} /><span className="font-semibold">{q.Driver.code || q.Driver.familyName}</span></span></td>
                          {(["Q1", "Q2", "Q3"] as const).map((k) => <td key={k} className={`r num ${best(k) ? "font-bold text-purple" : "text-ink-2"}`}>{q[k] || ""}</td>)}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
          {sprint.length > 0 && (
            <Panel title="Sprint">
              <table className="tbl">
                <tbody>
                  {sprint.slice(0, 8).map((r) => (
                    <tr key={r.Driver.driverId}>
                      <td className="num w-8 font-bold text-ink-2">{r.positionText}</td>
                      <td><span className="inline-flex items-center gap-2"><span className="stripe" style={{ background: color(r) }} /><span className="font-semibold">{r.Driver.familyName}</span></span></td>
                      <td className="r num text-ink-2">{r.Time?.time || r.status}</td>
                      <td className="r num font-bold">{r.points !== "0" ? r.points : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          )}
        </div>
      </div>

      {laps.length > 0 && (
        <Panel title="Lap chart" right={<span className="text-xs font-normal text-mute">position at the end of every lap · 0 is the grid · hover a line to isolate it</span>}>
          <div className="p-3">
            <LineChart series={lapSeries} xLabels={["Grid", ...laps.map((l) => `Lap ${l.number}`)]} invert yMin={1} yMax={results.length} height={460}
              xTicks={(i) => (i === 0 ? "Grid" : i % 5 === 0 ? String(i) : null)} yFormat={(v) => `P${v}`} ariaLabel="Lap chart" />
          </div>
        </Panel>
      )}

      {stints.length > 0 && (
        <Panel title="Tyre strategy">
          <div className="grid gap-1 p-4">
            {results.map((r) => {
              const num = Number(r.number);
              const own = stints.filter((s) => s.driver_number === num).sort((a, b) => a.stint_number - b.stint_number);
              const od = ofDrivers.find((d) => d.driver_number === num);
              return (
                <div key={r.Driver.driverId} className="grid grid-cols-[48px_1fr] items-center gap-2">
                  <span className="text-xs font-bold" style={{ color: od ? hex(od.team_colour) : color(r) }}>{r.Driver.code}</span>
                  <div className="relative h-4 rounded-sm bg-panel-2">
                    {own.map((s) => {
                      const from = (s.lap_start - 1) / totalLaps, to = (s.lap_end ?? totalLaps) / totalLaps;
                      return (
                        <div key={s.stint_number} className="absolute top-0 grid h-4 place-items-center overflow-hidden rounded-sm text-[9px] font-bold text-night"
                          style={{ left: `${from * 100}%`, width: `calc(${(to - from) * 100}% - 2px)`, background: tyreColor(s.compound) }}
                          title={`${s.compound}: laps ${s.lap_start}–${s.lap_end}${s.tyre_age_at_start ? `, ${s.tyre_age_at_start} laps old at fitting` : ", new"}`}>
                          {s.lap_end - s.lap_start >= 4 ? s.lap_end - s.lap_start + 1 : ""}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-ink-2">
              {["SOFT", "MEDIUM", "HARD", "INTERMEDIATE", "WET"].map((c) => (
                <span key={c} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: tyreColor(c) }} />{c.charAt(0) + c.slice(1).toLowerCase()}</span>
              ))}
              <span className="text-mute">Numbers: laps in the stint</span>
            </div>
          </div>
        </Panel>
      )}

      {pits.length > 0 && (
        <Panel title="Pit stops" right={<span className="text-xs font-normal text-mute">time in the pit lane</span>}>
          <div className="grid gap-x-6 p-4 sm:grid-cols-2 lg:grid-cols-4">
            {[...pits].sort((a, b) => (parseLap(a.duration) ?? 99) - (parseLap(b.duration) ?? 99)).slice(0, 24).map((p, i) => {
              const r = idToResult.get(p.driverId);
              return (
                <div key={`${p.driverId}-${p.stop}`} className="flex items-center gap-2 border-b border-line/60 py-1.5 text-sm">
                  <span className="num w-5 text-xs text-mute">{i + 1}</span>
                  <span className="stripe" style={{ background: r ? color(r) : "#888" }} />
                  <span className="font-semibold">{r?.Driver.code || p.driverId}</span>
                  <span className="text-xs text-mute">lap {p.lap}</span>
                  <span className="num ml-auto font-semibold">{p.duration}s</span>
                </div>
              );
            })}
          </div>
        </Panel>
      )}
    </div>
  );
}
