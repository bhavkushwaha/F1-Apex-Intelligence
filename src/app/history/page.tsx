import Link from "next/link";
import type { Metadata } from "next";
import { driverName, getAllPoles, getAllWinners, getChampions } from "@/lib/f1";
import { teamColor } from "@/lib/teams";
import { PageHead, Panel, SourceError } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "History" };

type Leader = { id: string; name: string; value: number; color: string; href?: string };

function top(map: Map<string, Leader>, n = 12) {
  return [...map.values()].sort((a, b) => b.value - a.value).slice(0, n);
}

export default async function History() {
  let error: string | null = null;
  let champs: Awaited<ReturnType<typeof getChampions>> | null = null;
  const wins = new Map<string, Leader>(), teamWins = new Map<string, Leader>(), poles = new Map<string, Leader>(), titles = new Map<string, Leader>();
  let races = 0;
  try {
    const [c, w, p] = await Promise.all([getChampions(), getAllWinners(), getAllPoles().catch(() => [])]);
    champs = c;
    races = w.length;
    const bump = (m: Map<string, Leader>, id: string, name: string, color: string, href?: string) => {
      const cur = m.get(id) || { id, name, value: 0, color, href };
      cur.value++;
      cur.color = color;
      m.set(id, cur);
    };
    for (const race of w) for (const r of race.Results || []) {
      bump(wins, r.Driver.driverId, driverName(r.Driver), `#${teamColor(r.Constructor.constructorId)}`, `/drivers/${r.Driver.driverId}`);
      bump(teamWins, r.Constructor.constructorId, r.Constructor.name, `#${teamColor(r.Constructor.constructorId)}`);
    }
    for (const race of p) for (const q of race.QualifyingResults || []) {
      bump(poles, q.Driver.driverId, driverName(q.Driver), `#${teamColor(q.Constructor.constructorId)}`, `/drivers/${q.Driver.driverId}`);
    }
    for (const d of c.drivers) if (d.s) bump(titles, d.s.Driver.driverId, driverName(d.s.Driver), `#${teamColor(d.s.Constructors[0]?.constructorId)}`, `/drivers/${d.s.Driver.driverId}`);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  if (error || !champs) return <><PageHead title="History" /><SourceError message={error || ""} /></>;

  const thisYear = new Date().getUTCFullYear();
  const constructorBy = new Map(champs.constructors.map((c) => [c.season, c.s]));
  const decades = new Map<number, typeof champs.drivers>();
  for (const d of champs.drivers) {
    const dec = Math.floor(Number(d.season) / 10) * 10;
    if (!decades.has(dec)) decades.set(dec, []);
    decades.get(dec)!.push(d);
  }

  return (
    <div>
      <PageHead title="History" sub={`Every world champion since 1950 and the all-time records, across ${races.toLocaleString()} Grands Prix.`} />
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
        <Board title="Most drivers' titles" rows={top(titles, 10)} />
        <Board title="Most race wins" rows={top(wins)} />
        <Board title="Most pole positions" rows={top(poles)} note={poles.size ? "Qualifying data is complete from 2003; earlier poles come from the archive where recorded." : "Pole data is loading slowly; reload to try again."} />
        <Board title="Most wins by a constructor" rows={top(teamWins)} />
      </div>

      <h2 className="display mb-3 mt-10 text-3xl font-semibold">World champions</h2>
      <div className="grid gap-4">
        {[...decades.entries()].sort((a, b) => b[0] - a[0]).map(([dec, list]) => (
          <Panel key={dec} title={`${dec}s`}>
            <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-5">
              {[...list].reverse().map((d) => {
                const c = constructorBy.get(d.season);
                const live = Number(d.season) === thisYear;
                return (
                  <div key={d.season} className="bg-panel p-3">
                    <div className="flex items-baseline justify-between">
                      <Link href={`/standings?season=${d.season}`} className="display text-2xl font-bold hover:text-purple" style={{ fontWeight: 700 }}>{d.season}</Link>
                      {live && <span className="text-[10px] text-mute">after round {d.round}</span>}
                    </div>
                    {d.s && (
                      <Link href={`/drivers/${d.s.Driver.driverId}`} className="mt-1 flex items-center gap-2 hover:underline">
                        <span className="stripe" style={{ background: `#${teamColor(d.s.Constructors[0]?.constructorId)}` }} />
                        <span className="truncate font-semibold">{driverName(d.s.Driver)}</span>
                      </Link>
                    )}
                    <div className="mt-0.5 truncate text-xs text-ink-2">{d.s?.Constructors[0]?.name} · {d.s?.points} pts · {d.s?.wins} wins</div>
                    {c && <div className="mt-1 truncate text-xs text-mute">Constructors: {c.Constructor.name}</div>}
                  </div>
                );
              })}
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}

function Board({ title, rows, note }: { title: string; rows: Leader[]; note?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Panel title={title}>
      <ol className="grid gap-1.5 p-4">
        {rows.map((r, i) => (
          <li key={r.id} className="grid grid-cols-[18px_1fr_36px] items-center gap-2 text-sm">
            <span className="num text-xs text-mute">{i + 1}</span>
            <div className="min-w-0">
              {r.href ? <Link href={r.href} className="block truncate font-semibold hover:underline">{r.name}</Link> : <span className="block truncate font-semibold">{r.name}</span>}
              <div className="mt-0.5 h-1.5 rounded-sm bg-panel-2"><div className="h-1.5 rounded-sm" style={{ width: `${(r.value / max) * 100}%`, background: r.color }} /></div>
            </div>
            <span className="display num text-right text-xl font-bold" style={{ fontWeight: 700 }}>{r.value}</span>
          </li>
        ))}
      </ol>
      {note && <p className="px-4 pb-3 text-[11px] text-mute">{note}</p>}
    </Panel>
  );
}
