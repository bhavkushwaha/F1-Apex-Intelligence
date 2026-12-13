import Link from "next/link";
import type { Metadata } from "next";
import { driverName, getConstructorStandings, getDriverStandings, getSeasonResults, getSeasonSprints, getSeasons } from "@/lib/f1";
import { currentYear } from "@/lib/jolpica";
import { teamColor } from "@/lib/teams";
import { PageHead, Panel, SeasonPicker, SourceError } from "@/components/ui";
import { LineChart, type Series } from "@/components/f1/LineChart";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Standings" };

export default async function Standings({ searchParams }: { searchParams: Promise<{ season?: string }> }) {
  const sp = await searchParams;
  const season = Math.min(currentYear(), Math.max(1950, Number(sp.season) || currentYear()));
  let error: string | null = null;
  let seasons: number[] = [];
  let drivers: Awaited<ReturnType<typeof getDriverStandings>> = { round: "", standings: [] };
  let teams: Awaited<ReturnType<typeof getConstructorStandings>> = { round: undefined, standings: [] };
  let series: Series[] = [];
  let teamSeries: Series[] = [];
  let labels: string[] = [];
  try {
    const [s, d, t, results, sprints] = await Promise.all([
      getSeasons(), getDriverStandings(season), getConstructorStandings(season), getSeasonResults(season), getSeasonSprints(season),
    ]);
    seasons = s; drivers = d; teams = t;
    const rounds = results.map((r) => Number(r.round)).sort((a, b) => a - b);
    labels = rounds.map((r) => results.find((x) => Number(x.round) === r)!.raceName.replace(" Grand Prix", " GP"));
    const perDriver = new Map<string, number[]>();
    const perTeam = new Map<string, number[]>();
    const add = (map: Map<string, number[]>, key: string, idx: number, pts: number) => {
      if (!map.has(key)) map.set(key, new Array(rounds.length).fill(0));
      map.get(key)![idx] += pts;
    };
    for (const race of [...results, ...sprints]) {
      const idx = rounds.indexOf(Number(race.round));
      if (idx < 0) continue;
      for (const r of [...(race.Results || []), ...(race.SprintResults || [])]) {
        add(perDriver, r.Driver.driverId, idx, Number(r.points) || 0);
        add(perTeam, r.Constructor.constructorId, idx, Number(r.points) || 0);
      }
    }
    const cumulate = (arr: number[]) => arr.reduce<number[]>((acc, v, i) => (acc.push((acc[i - 1] || 0) + v), acc), []);
    const teamSeen = new Map<string, number>();
    series = d.standings.slice(0, 10).map((st) => {
      const tid = st.Constructors[0]?.constructorId;
      const k = (teamSeen.get(tid) || 0) + 1;
      teamSeen.set(tid, k);
      return {
        id: st.Driver.driverId,
        label: st.Driver.code || st.Driver.familyName,
        color: `#${teamColor(tid)}`,
        dashed: k > 1,
        values: cumulate(perDriver.get(st.Driver.driverId) || []),
      };
    });
    teamSeries = t.standings.slice(0, 10).map((st) => ({
      id: st.Constructor.constructorId,
      label: st.Constructor.name,
      color: `#${teamColor(st.Constructor.constructorId)}`,
      values: cumulate(perTeam.get(st.Constructor.constructorId) || []),
    }));
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  const leader = Number(drivers.standings[0]?.points || 0);
  return (
    <div>
      <PageHead title={`${season} standings`} sub={drivers.round ? `After round ${drivers.round}. Points include sprints.` : undefined}>
        {seasons.length > 0 && <SeasonPicker seasons={seasons} value={season} base="/standings" />}
      </PageHead>
      {error ? <SourceError message={error} /> : (
        <div className="grid gap-4">
          {series.length > 0 && labels.length > 1 && (
            <Panel title="How the title fight unfolded" right={<span className="text-xs font-normal text-mute">top 10, cumulative points · dashed line: second driver of a team</span>}>
              <div className="p-3">
                <LineChart series={series} xLabels={labels} xTicks={(i) => (i % 2 === 0 ? String(i + 1) : null)} ariaLabel={`Points progression ${season}`} />
              </div>
            </Panel>
          )}
          <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
            <Panel title="Drivers">
              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead><tr><th className="w-10">Pos</th><th>Driver</th><th>Team</th><th className="r">Wins</th><th className="r">Points</th><th className="r">Gap</th></tr></thead>
                  <tbody>
                    {drivers.standings.map((s, i) => (
                      <tr key={s.Driver.driverId}>
                        <td className="display text-lg font-bold text-ink-2" style={{ fontWeight: 700 }}>{s.position || s.positionText}</td>
                        <td>
                          <Link href={`/drivers/${s.Driver.driverId}`} className="inline-flex items-center gap-2 hover:underline">
                            <span className="stripe" style={{ background: `#${teamColor(s.Constructors[0]?.constructorId)}` }} />
                            <span className="font-semibold">{driverName(s.Driver)}</span>
                            {s.Driver.code && <span className="text-xs text-mute">{s.Driver.code}</span>}
                          </Link>
                        </td>
                        <td className="text-ink-2">{s.Constructors.map((c) => c.name).join(" / ")}</td>
                        <td className="r num">{s.wins}</td>
                        <td className="r num font-bold">{s.points}</td>
                        <td className="r num text-mute">{i === 0 ? "" : `−${(leader - Number(s.points)).toString()}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
            <div className="grid content-start gap-4" id="constructors">
              <Panel title="Constructors">
                {teams.standings.length === 0 ? <p className="p-4 text-sm text-mute">The constructors&apos; championship started in 1958.</p> : (
                  <table className="tbl">
                    <thead><tr><th className="w-10">Pos</th><th>Team</th><th className="r">Wins</th><th className="r">Points</th></tr></thead>
                    <tbody>
                      {teams.standings.map((s) => (
                        <tr key={s.Constructor.constructorId}>
                          <td className="display text-lg font-bold text-ink-2" style={{ fontWeight: 700 }}>{s.position || s.positionText}</td>
                          <td><span className="inline-flex items-center gap-2"><span className="stripe" style={{ background: `#${teamColor(s.Constructor.constructorId)}` }} /><span className="font-semibold">{s.Constructor.name}</span></span></td>
                          <td className="r num">{s.wins}</td>
                          <td className="r num font-bold">{s.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Panel>
              {teamSeries.length > 0 && labels.length > 1 && (
                <Panel title="Constructors, round by round">
                  <div className="p-3"><LineChart series={teamSeries} xLabels={labels} height={300} xTicks={(i) => (i % 4 === 0 ? String(i + 1) : null)} ariaLabel={`Constructor points ${season}`} /></div>
                </Panel>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
