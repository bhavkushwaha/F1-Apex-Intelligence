import Link from "next/link";
import type { Metadata } from "next";
import { getDriver, getDriverCareer, getSchedule } from "@/lib/f1";
import { currentYear } from "@/lib/jolpica";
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
  let roundsThisYear = 0;
  try {
    [driver, career] = await Promise.all([getDriver(id), getDriverCareer(id)]);
    roundsThisYear = (await getSchedule(currentYear())).length;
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
  const titles = career.seasons.filter((s) => s.s?.position === "1" && (Number(s.season) < currentYear() || Number(s.round) >= roundsThisYear)).map((s) => s.season);
  const latestTeam = results.at(-1)?.r.Constructor;
  const color = `#${teamColor(latestTeam?.constructorId)}`;
  const age = driver.dateOfBirth ? Math.floor((Date.now() - new Date(driver.dateOfBirth).getTime()) / (365.25 * 86400_000)) : null;
  const bestSeason = Math.min(...career.seasons.map((s) => Number(s.s?.position || 99)));
  const maxPos = Math.max(20, ...career.seasons.map((s) => Number(s.s?.position || 0)));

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
        <Stat label="Points" value={Math.round(points)} />
        <Stat label="Best finish in title" value={Number.isFinite(bestSeason) && bestSeason < 99 ? `P${bestSeason}` : "—"} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <Panel title="Championship position by season" right={<span className="text-xs font-normal text-mute">taller is better</span>}>
          <div className="flex h-56 items-end gap-1 overflow-x-auto p-4">
            {career.seasons.map((s) => {
              const pos = Number(s.s?.position || maxPos);
              const h = ((maxPos + 1 - pos) / maxPos) * 100;
              return (
                <Link key={s.season} href={`/standings?season=${s.season}`} className="group flex min-w-[26px] flex-1 flex-col items-center justify-end gap-1" title={`${s.season}: P${s.s?.positionText}, ${s.s?.points} pts with ${s.s?.Constructors?.[0]?.name}`}>
                  <span className="num text-[10px] text-ink-2">P{s.s?.positionText}</span>
                  <div className="w-full rounded-t-sm transition-[filter] group-hover:brightness-125" style={{ height: `${Math.max(4, h)}%`, background: pos === 1 ? "var(--color-purple)" : `#${teamColor(s.s?.Constructors?.[0]?.constructorId)}` }} />
                  <span className="num text-[10px] text-mute">{String(s.season).slice(2)}</span>
                </Link>
              );
            })}
          </div>
        </Panel>
        <Panel title="Seasons">
          <div className="max-h-[300px] overflow-auto scroll-thin">
            <table className="tbl">
              <thead><tr><th>Season</th><th>Team</th><th className="r">Pos</th><th className="r">Wins</th><th className="r">Points</th></tr></thead>
              <tbody>
                {[...career.seasons].reverse().map((s) => (
                  <tr key={s.season}>
                    <td><Link className="hover:underline" href={`/standings?season=${s.season}`}>{s.season}</Link></td>
                    <td><span className="inline-flex items-center gap-2"><span className="stripe" style={{ background: `#${teamColor(s.s?.Constructors?.[0]?.constructorId)}` }} />{s.s?.Constructors?.map((c) => c.name).join(" / ")}</span></td>
                    <td className={`r num font-bold ${s.s?.position === "1" ? "text-purple" : ""}`}>{s.s?.positionText}</td>
                    <td className="r num">{s.s?.wins}</td>
                    <td className="r num">{s.s?.points}</td>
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
