import Link from "next/link";
import type { Metadata } from "next";
import { getChampions, getDriver, getDriverCareer } from "@/lib/f1";
import { teamColor } from "@/lib/teams";
import { fmtDate } from "@/lib/format";
import { Panel, SourceError, Stat } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const d = await getDriver(id);
    return { title: d ? `${d.givenName} ${d.familyName}` : "Driver" };
  } catch {
    return { title: "Driver" };
  }
}

export default async function DriverPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let error: string | null = null;
  let driver: Awaited<ReturnType<typeof getDriver>> = null;
  let career: Awaited<ReturnType<typeof getDriverCareer>> | null = null;
  let titles: number[] = [];
  try {
    [driver, career] = await Promise.all([getDriver(id), getDriverCareer(id)]);
    titles = (await getChampions()).filter((c) => c.driverId === id && !c.live).map((c) => c.season);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  if (error || !driver || !career) return <SourceError message={error || "Driver not found."} />;

  const results = career.results.flatMap((race) => (race.Results || []).map((r) => ({ race, r })));
  results.sort((a, b) => Number(a.race.season) - Number(b.race.season) || Number(a.race.round) - Number(b.race.round));
  const starts = results.filter(({ r }) => r.grid !== "0" || Number(r.laps) > 0).length;
  const wins = results.filter(({ r }) => r.position === "1");
  const podiums = results.filter(({ r }) => Number(r.position) <= 3).length;
  const poles = results.filter(({ r }) => r.grid === "1").length;
  const fastest = results.filter(({ r }) => r.FastestLap?.rank === "1").length;
  const points = results.reduce((s, { r }) => s + Number(r.points || 0), 0);
  // season-by-season summary built from race results (sprint points are not included)
  const bySeason = new Map<number, { season: number; teams: Map<string, string>; races: number; wins: number; podiums: number; points: number; best: number }>();
  for (const { race, r } of results) {
    const y = Number(race.season);
    if (!bySeason.has(y)) bySeason.set(y, { season: y, teams: new Map(), races: 0, wins: 0, podiums: 0, points: 0, best: 99 });
    const s = bySeason.get(y)!;
    s.teams.set(r.Constructor.constructorId, r.Constructor.name);
    s.races++;
    const pos = Number(r.position);
    if (pos === 1) s.wins++;
    if (pos <= 3) s.podiums++;
    if (Number.isFinite(pos)) s.best = Math.min(s.best, pos);
    s.points += Number(r.points || 0);
  }
  const seasons = [...bySeason.values()].sort((a, b) => a.season - b.season);
  const maxPod = Math.max(1, ...seasons.map((s) => s.podiums));
  const latestTeam = results.at(-1)?.r.Constructor;
  const color = `#${teamColor(latestTeam?.constructorId)}`;
  const age = driver.dateOfBirth ? Math.floor((Date.now() - new Date(driver.dateOfBirth).getTime()) / (365.25 * 86400_000)) : null;

  return (
    <div className="grid gap-4">
      <div className="relative overflow-hidden border-b border-line pb-5">
        <div className="absolute -right-4 -top-8 select-none text-[180px] font-bold leading-none opacity-[0.06] display" style={{ fontWeight: 800 }}>{driver.permanentNumber}</div>
        <div className="text-sm text-ink-2"><Link href="/drivers" className="hover:text-ink">Drivers</Link></div>
        <div className="mt-1 flex items-center gap-3">
          <span className="stripe" style={{ background: color, width: 5, height: 56 }} />
          <div>
            <div className="text-lg text-ink-2">{driver.givenName}</div>
            <h1 className="display text-5xl font-bold uppercase sm:text-6xl" style={{ fontWeight: 700 }}>{driver.familyName}</h1>
          </div>
        </div>
        <p className="mt-2 text-sm text-ink-2">
          {driver.nationality}{age != null ? `, ${age} years old` : ""}{driver.dateOfBirth ? ` (born ${fmtDate(driver.dateOfBirth)})` : ""}
          {latestTeam ? ` · last raced for ${latestTeam.name}` : ""}
          {driver.url && <> · <a className="text-purple hover:underline" href={driver.url} target="_blank" rel="noreferrer">Wikipedia</a></>}
        </p>
      </div>

      <div className="panel grid grid-cols-2 gap-5 p-4 sm:grid-cols-4 lg:grid-cols-8">
        <Stat label="Titles" value={titles.length} sub={titles.join(", ") || "—"} />
        <Stat label="Starts" value={starts} />
        <Stat label="Wins" value={wins.length} sub={starts ? `${((wins.length / starts) * 100).toFixed(1)}% of starts` : undefined} />
        <Stat label="Podiums" value={podiums} />
        <Stat label="Pole starts" value={poles} sub="started from P1" />
        <Stat label="Fastest laps" value={fastest} sub="recorded from 2004" />
        <Stat label="Race points" value={Math.round(points)} sub="sprints not included" />
        <Stat label="Seasons" value={seasons.length} sub={seasons.length ? `${seasons[0].season}–${seasons[seasons.length - 1].season}` : undefined} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <Panel title="Wins and podiums by season" right={<span className="text-xs font-normal text-mute">solid: wins · faded: podiums · purple year: title</span>}>
          <div className="flex h-56 items-end gap-1 overflow-x-auto p-4">
            {seasons.map((s) => {
              const c = `#${teamColor([...s.teams.keys()].at(-1))}`;
              const champ = titles.includes(s.season);
              return (
                <Link key={s.season} href={`/standings?season=${s.season}`} className="group flex h-full min-w-[26px] flex-1 flex-col items-center justify-end gap-1" title={`${s.season}: ${s.wins} wins, ${s.podiums} podiums, ${s.points} pts with ${[...s.teams.values()].join(" / ")}`}>
                  <span className="num text-[10px] text-ink-2">{s.podiums || ""}</span>
                  <div className="relative w-full rounded-t-sm" style={{ height: `${Math.max(2, (s.podiums / maxPod) * 100)}%`, background: `${c}55` }}>
                    <div className="absolute inset-x-0 bottom-0 rounded-t-sm" style={{ height: `${s.podiums ? (s.wins / s.podiums) * 100 : 0}%`, background: c }} />
                  </div>
                  <span className={`num text-[10px] ${champ ? "font-bold text-purple" : "text-mute"}`}>{String(s.season).slice(2)}</span>
                </Link>
              );
            })}
          </div>
        </Panel>
        <Panel title="Seasons">
          <div className="max-h-[300px] overflow-auto scroll-thin">
            <table className="tbl">
              <thead><tr><th>Season</th><th>Team</th><th className="r">Races</th><th className="r">Best</th><th className="r">Wins</th><th className="r">Points</th></tr></thead>
              <tbody>
                {[...seasons].reverse().map((s) => (
                  <tr key={s.season}>
                    <td><Link className={`hover:underline ${titles.includes(s.season) ? "font-bold text-purple" : ""}`} href={`/standings?season=${s.season}`}>{s.season}</Link></td>
                    <td><span className="inline-flex items-center gap-2"><span className="stripe" style={{ background: `#${teamColor([...s.teams.keys()].at(-1))}` }} />{[...s.teams.values()].join(" / ")}</span></td>
                    <td className="r num">{s.races}</td>
                    <td className="r num">{s.best < 99 ? `P${s.best}` : "—"}</td>
                    <td className="r num">{s.wins}</td>
                    <td className="r num">{Math.round(s.points * 10) / 10}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Panel title={`Race wins (${wins.length})`}>
        {wins.length === 0 ? <p className="p-4 text-sm text-mute">No wins yet.</p> : (
          <div className="grid gap-x-6 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {[...wins].reverse().map(({ race, r }) => (
              <Link key={`${race.season}-${race.round}`} href={`/race/${race.season}/${race.round}`} className="flex items-center gap-2 border-b border-line/60 py-1.5 text-sm hover:text-purple">
                <span className="num w-10 text-xs text-mute">{race.season}</span>
                <span className="truncate">{race.raceName.replace(" Grand Prix", " GP")}</span>
                <span className="ml-auto text-xs text-mute">from P{r.grid}</span>
              </Link>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
