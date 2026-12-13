import Link from "next/link";
import type { Metadata } from "next";
import { driverName, getAllPoles, getAllWinners, getChampions, type Champion } from "@/lib/f1";
import { teamColor } from "@/lib/teams";
import { PageHead, Panel, SourceError } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "History" };

type Leader = { id: string; name: string; value: number; color: string; href?: string };

function top(map: Map<string, Leader>, n = 12) {
  return [...map.values()].sort((a, b) => b.value - a.value).slice(0, n);
}

export default async function History() {
  let champs: Champion[] = [];
  try {
    champs = await getChampions();
  } catch (e) {
    return <><PageHead title="History" /><SourceError message={e instanceof Error ? e.message : String(e)} /></>;
  }
  const wins = new Map<string, Leader>(), teamWins = new Map<string, Leader>(), poles = new Map<string, Leader>(), titles = new Map<string, Leader>(), teamTitles = new Map<string, Leader>();
  const bump = (m: Map<string, Leader>, id: string, name: string, color: string, href?: string) => {
    const cur = m.get(id) || { id, name, value: 0, color, href };
    cur.value++;
    cur.color = color;
    m.set(id, cur);
  };
  for (const c of champs) {
    if (c.live) continue;
    bump(titles, c.driverId, c.driver, `#${teamColor(c.constructorId)}`, `/drivers/${c.driverId}`);
    if (c.constructorsChampion) bump(teamTitles, c.constructorsChampion.constructorId, c.constructorsChampion.name, `#${teamColor(c.constructorsChampion.constructorId)}`);
  }
  // Wins and poles need a dozen archive pages each; they're cached for a day once fetched.
  let races = 0, winsError: string | null = null;
  const [w, p] = await Promise.all([getAllWinners().catch((e: Error) => { winsError = e.message; return []; }), getAllPoles().catch(() => [])]);
  races = w.length;
  for (const race of w) for (const r of race.Results || []) {
    bump(wins, r.Driver.driverId, driverName(r.Driver), `#${teamColor(r.Constructor.constructorId)}`, `/drivers/${r.Driver.driverId}`);
    bump(teamWins, r.Constructor.constructorId, r.Constructor.name, `#${teamColor(r.Constructor.constructorId)}`);
  }
  for (const race of p) for (const q of race.QualifyingResults || []) {
    bump(poles, q.Driver.driverId, driverName(q.Driver), `#${teamColor(q.Constructor.constructorId)}`, `/drivers/${q.Driver.driverId}`);
  }

  const decades = new Map<number, Champion[]>();
  for (const c of champs) {
    const dec = Math.floor(c.season / 10) * 10;
    if (!decades.has(dec)) decades.set(dec, []);
    decades.get(dec)!.push(c);
  }
  const pending = winsError ? "The race archive is busy right now; reload in a minute to fill this in." : undefined;

  return (
    <div>
      <PageHead title="History" sub={`Every world champion since 1950${races ? ` and the all-time records across ${races.toLocaleString()} Grands Prix` : ""}.`} />
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
        <Board title="Most drivers' titles" rows={top(titles, 10)} />
        <Board title="Most race wins" rows={top(wins)} note={wins.size ? undefined : pending} />
        <Board title="Most qualifying P1s" rows={top(poles)} note={poles.size ? "Fastest in qualifying, as recorded in the archive (can differ from official pole counts)." : pending} />
        <Board title="Most constructors' titles" rows={top(teamTitles, 10)} />
      </div>

      <h2 className="display mb-3 mt-10 text-3xl font-semibold">World champions</h2>
      <div className="grid gap-4">
        {[...decades.entries()].sort((a, b) => b[0] - a[0]).map(([dec, list]) => (
          <Panel key={dec} title={`${dec}s`}>
            <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-5">
              {[...list].reverse().map((c) => (
                <div key={c.season} className="bg-panel p-3">
                  <div className="flex items-baseline justify-between">
                    <Link href={`/standings?season=${c.season}`} className="display text-2xl font-bold hover:text-purple" style={{ fontWeight: 700 }}>{c.season}</Link>
                    {c.live && <span className="text-[10px] text-mute">leader after round {c.live.round} of {c.live.of}</span>}
                  </div>
                  <Link href={`/drivers/${c.driverId}`} className="mt-1 flex items-center gap-2 hover:underline">
                    <span className="stripe" style={{ background: `#${teamColor(c.constructorId)}` }} />
                    <span className="truncate font-semibold">{c.driver}</span>
                  </Link>
                  <div className="mt-0.5 truncate text-xs text-ink-2">{c.team}{c.points ? ` · ${c.points} pts · ${c.wins} wins` : ""}</div>
                  {c.constructorsChampion && <div className="mt-1 truncate text-xs text-mute">Constructors: {c.constructorsChampion.name}</div>}
                </div>
              ))}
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
      {rows.length === 0 && <p className="p-4 text-sm text-mute">{note || "No data yet."}</p>}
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
      {note && rows.length > 0 && <p className="px-4 pb-3 text-[11px] text-mute">{note}</p>}
    </Panel>
  );
}
