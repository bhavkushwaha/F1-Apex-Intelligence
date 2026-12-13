import Link from "next/link";
import { listSessions, listMeetings } from "@/lib/replay";
import { driverName, getConstructorStandings, getDriverStandings, getRaceResult, getSchedule, getSeasonResults, sessionIso, type JRace } from "@/lib/f1";
import { outlineForJolpica } from "@/lib/circuits";
import { teamColor } from "@/lib/teams";
import { fmtDate } from "@/lib/format";
import { ReplayPlayer } from "@/components/replay/ReplayPlayer";
import { CircuitThumb } from "@/components/f1/CircuitThumb";
import { Countdown } from "@/components/f1/Countdown";
import { Panel, SourceError } from "@/components/ui";

export const dynamic = "force-dynamic";

async function safe<T>(p: Promise<T>): Promise<{ data: T | null; error: string | null }> {
  try { return { data: await p, error: null }; } catch (e) { return { data: null, error: e instanceof Error ? e.message : String(e) }; }
}

async function latestRace() {
  const year = new Date().getUTCFullYear();
  for (const y of [year, year - 1]) {
    const sessions = (await listSessions(y)).filter((s) => s.session_name === "Race");
    const last = sessions.sort((a, b) => (a.date_start < b.date_start ? 1 : -1))[0];
    if (last) {
      const meeting = (await listMeetings(y)).find((m) => m.meeting_key === last.meeting_key);
      return { ...last, meeting_name: meeting?.meeting_name || last.country_name };
    }
  }
  return null;
}

export const metadata = { title: "Pit wall" };

export default async function PitWall() {
  const year = new Date().getUTCFullYear();
  const [latest, last, drivers, teams, schedule, season] = await Promise.all([
    safe(latestRace()),
    safe(getRaceResult("current", "last")),
    safe(getDriverStandings("current")),
    safe(getConstructorStandings("current")),
    safe(getSchedule("current")),
    safe(getSeasonResults("current")),
  ]);

  const now = Date.now();
  const upcoming = (schedule.data || []).find((r) => new Date(sessionIso(r) || r.date).getTime() > now);
  const races = schedule.data || [];
  const done = races.filter((r) => new Date(sessionIso(r) || r.date).getTime() < now).length;
  const leader = drivers.data?.standings[0];
  const seasonYear = races[0]?.season || String(year);

  // wins and podiums this season
  const tally = new Map<string, { name: string; color: string; wins: number; podiums: number }>();
  for (const race of season.data || []) {
    for (const r of race.Results || []) {
      const pos = Number(r.position);
      if (pos > 3) continue;
      const key = r.Driver.driverId;
      const cur = tally.get(key) || { name: r.Driver.familyName, color: `#${teamColor(r.Constructor.constructorId)}`, wins: 0, podiums: 0 };
      cur.podiums++;
      if (pos === 1) cur.wins++;
      tally.set(key, cur);
    }
  }
  const winners = [...tally.values()].filter((x) => x.podiums).sort((a, b) => b.wins - a.wins || b.podiums - a.podiums).slice(0, 8);
  const maxPod = Math.max(1, ...winners.map((w) => w.podiums));

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 2xl:grid-cols-[1fr_400px]">
        <section aria-label="Latest race replay">
          {latest.data ? (
            <>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm text-ink-2">
                  The latest race, replayed on real car positions. <Link href={`/replay/${latest.data.session_key}`} className="font-semibold text-accent hover:underline">Open the full replay</Link>
                </p>
              </div>
              <ReplayPlayer sessionKey={latest.data.session_key} compact autoplay />
            </>
          ) : (
            <SourceError message={latest.error || "No recent race found."} />
          )}
        </section>

        <div className="grid content-start gap-4 sm:grid-cols-2 2xl:grid-cols-1">
          <Panel title={last.data ? `${last.data.raceName}, podium` : "Last race"} right={last.data && <Link className="text-xs text-accent hover:underline" href={`/race/${last.data.season}/${last.data.round}`}>Full result</Link>}>
            {last.data ? <Podium race={last.data} /> : <div className="p-4"><SourceError message={last.error || ""} /></div>}
          </Panel>

          <Panel title={`${seasonYear} drivers' championship`} right={<Link className="text-xs text-accent hover:underline" href="/standings">Standings</Link>}>
            {drivers.data ? (
              <table className="tbl">
                <tbody>
                  {drivers.data.standings.slice(0, 8).map((s, i) => {
                    const gap = Number(leader?.points || 0) - Number(s.points);
                    return (
                      <tr key={s.Driver.driverId}>
                        <td className="display w-8 text-lg font-bold text-ink-2" style={{ fontWeight: 700 }}>{s.position || s.positionText}</td>
                        <td>
                          <Link href={`/drivers/${s.Driver.driverId}`} className="inline-flex items-center gap-2 hover:underline">
                            <span className="stripe" style={{ background: `#${teamColor(s.Constructors[0]?.constructorId)}` }} />
                            <span className="font-semibold">{driverName(s.Driver)}</span>
                          </Link>
                        </td>
                        <td className="r num font-semibold">{s.points}</td>
                        <td className="r num w-14 text-xs text-mute">{i === 0 ? "" : `−${gap}`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : <div className="p-4"><SourceError message={drivers.error || ""} /></div>}
          </Panel>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title={upcoming ? "Next race" : `${seasonYear} season`}>
          {upcoming ? (
            <div className="flex items-center gap-4 p-4">
              <CircuitThumb outline={outlineForJolpica(upcoming.Circuit.circuitId)} size={96} color="var(--color-accent)" />
              <div className="min-w-0">
                <div className="text-xs text-mute">Round {upcoming.round} · {fmtDate(upcoming.date)}</div>
                <div className="display truncate text-3xl font-bold" style={{ fontWeight: 700 }}>{upcoming.raceName}</div>
                <div className="truncate text-sm text-ink-2">{upcoming.Circuit.circuitName}</div>
                <Countdown iso={sessionIso(upcoming)!} className="mt-2" />
              </div>
            </div>
          ) : schedule.error ? (
            <div className="p-4"><SourceError message={schedule.error} /></div>
          ) : (
            <div className="p-4">
              <div className="text-sm text-ink-2">All {races.length} rounds are done.</div>
              {leader && (
                <div className="mt-3 flex items-center gap-3">
                  <span className="stripe" style={{ background: `#${teamColor(leader.Constructors[0]?.constructorId)}`, height: 44, width: 4 }} />
                  <div>
                    <div className="text-xs text-mute">World champion</div>
                    <div className="display text-3xl font-bold" style={{ fontWeight: 700 }}>{driverName(leader.Driver)}</div>
                    <div className="text-sm text-ink-2">{leader.points} points, {leader.wins} wins, {leader.Constructors[0]?.name}</div>
                  </div>
                </div>
              )}
              {teams.data?.standings[0] && (
                <div className="mt-3 text-sm text-ink-2">Constructors&apos; title: <span className="font-semibold text-ink">{teams.data.standings[0].Constructor.name}</span> with {teams.data.standings[0].points} points.</div>
              )}
              <Link href="/calendar" className="mt-3 inline-block text-sm font-semibold text-accent hover:underline">See the calendar</Link>
            </div>
          )}
          {races.length > 0 && (
            <div className="px-4 pb-4">
              <div className="mb-1 flex justify-between text-xs text-mute"><span>Season progress</span><span className="num">{done} of {races.length}</span></div>
              <div className="flex gap-[2px]">
                {races.map((r) => (
                  <Link key={r.round} href={`/race/${r.season}/${r.round}`} title={r.raceName} className="h-2 flex-1 rounded-[1px]" style={{ background: Number(r.round) <= done ? "var(--color-accent)" : "var(--color-line-2)" }} />
                ))}
              </div>
            </div>
          )}
        </Panel>

        <Panel title="Wins and podiums this season" className="lg:col-span-1">
          <div className="grid gap-2 p-4">
            {winners.length === 0 && <p className="text-sm text-mute">No races yet this season.</p>}
            {winners.map((w) => (
              <div key={w.name} className="grid grid-cols-[88px_1fr_54px] items-center gap-2 text-sm">
                <span className="truncate font-semibold">{w.name}</span>
                <div className="relative h-4">
                  <div className="absolute inset-y-0 left-0 rounded-sm opacity-35" style={{ width: `${(w.podiums / maxPod) * 100}%`, background: w.color }} />
                  <div className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${(w.wins / maxPod) * 100}%`, background: w.color }} />
                </div>
                <span className="num text-right text-xs text-ink-2">{w.wins}W · {w.podiums}P</span>
              </div>
            ))}
            {winners.length > 0 && <p className="mt-1 text-[11px] text-mute">Solid bar: wins. Faded bar: podiums.</p>}
          </div>
        </Panel>

        <Panel title="Constructors" right={<Link className="text-xs text-accent hover:underline" href="/standings#constructors">All teams</Link>}>
          {teams.data ? (
            <div className="grid gap-1.5 p-4">
              {teams.data.standings.slice(0, 10).map((s) => {
                const max = Number(teams.data!.standings[0]?.points || 1);
                const c = `#${teamColor(s.Constructor.constructorId)}`;
                return (
                  <div key={s.Constructor.constructorId} className="grid grid-cols-[110px_1fr_42px] items-center gap-2 text-sm">
                    <span className="truncate font-semibold">{s.Constructor.name}</span>
                    <div className="h-3 rounded-sm bg-panel-2"><div className="h-3 rounded-sm" style={{ width: `${(Number(s.points) / max) * 100}%`, background: c }} /></div>
                    <span className="num text-right text-xs text-ink-2">{s.points}</span>
                  </div>
                );
              })}
            </div>
          ) : <div className="p-4"><SourceError message={teams.error || ""} /></div>}
        </Panel>
      </div>

      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="display text-2xl font-semibold">Jump into</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/replay", t: "Replay any race", d: "Real car positions since 2023, lap-time rebuilds back to 1996." },
            { href: "/telemetry", t: "Compare two laps", d: "Speed, throttle, braking and gears, corner by corner." },
            { href: "/standings", t: "Title fight, round by round", d: "Points progression for any season since 1950." },
            { href: "/history", t: "Every champion", d: "Seventy-plus years of titles, wins and poles." },
          ].map((x) => (
            <Link key={x.href} href={x.href} className="panel group p-4 transition-colors hover:border-accent/60">
              <div className="font-semibold group-hover:text-accent">{x.t}</div>
              <p className="mt-1 text-sm text-ink-2">{x.d}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function Podium({ race }: { race: JRace }) {
  const top = (race.Results || []).slice(0, 3);
  const order = [top[1], top[0], top[2]].filter(Boolean);
  const heights = { 1: 92, 2: 70, 3: 56 } as Record<number, number>;
  return (
    <div className="p-4">
      <div className="text-xs text-mute">{fmtDate(race.date)} · {race.Circuit.circuitName}</div>
      <div className="mt-3 grid grid-cols-3 items-end gap-2">
        {order.map((r) => {
          const pos = Number(r.position);
          const c = `#${teamColor(r.Constructor.constructorId)}`;
          return (
            <div key={r.Driver.driverId} className="text-center">
              <Link href={`/drivers/${r.Driver.driverId}`} className="block truncate text-sm font-bold hover:underline">{r.Driver.familyName}</Link>
              <div className="truncate text-[11px] text-mute">{r.Constructor.name}</div>
              <div className="mt-1.5 grid place-items-center rounded-t" style={{ height: heights[pos], background: `linear-gradient(180deg, ${c}55, ${c}14)`, borderTop: `3px solid ${c}` }}>
                <span className="display text-4xl font-bold" style={{ fontWeight: 800 }}>{pos}</span>
              </div>
              <div className="num mt-1 text-[11px] text-ink-2">{pos === 1 ? r.Time?.time : r.Time?.time || r.status}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
