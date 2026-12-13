import Link from "next/link";
import type { Metadata } from "next";
import { SEASON_2027 } from "@/data/season2027";
import { getChampions, getDriverStandings } from "@/lib/f1";
import { outlineForJolpica } from "@/lib/circuits";
import { teamColor } from "@/lib/teams";
import { fmtDate } from "@/lib/format";
import { CircuitThumb } from "@/components/f1/CircuitThumb";
import { Countdown } from "@/components/f1/Countdown";
import { Panel } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "2027 season", description: "The 2027 Formula 1 calendar, grid and what's new." };

const NEW_SPRINTS = new Set(["bahrain", "albert_park", "suzuka", "monaco", "yas_marina"]);
const NEW_VENUES = new Set(["portimao", "istanbul"]);

function range(from: string, to: string) {
  const a = new Date(`${from}T12:00:00Z`), b = new Date(`${to}T12:00:00Z`);
  const m = (d: Date) => d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
  return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()}–${b.getUTCDate()} ${m(b)}` : `${a.getUTCDate()} ${m(a)} – ${b.getUTCDate()} ${m(b)}`;
}

export default async function Season2027() {
  const s = SEASON_2027;
  // 2026 finishing positions, to show where each driver comes from
  let last: Map<string, { pos: string; points: string }> = new Map();
  let champ: string | null = null;
  try {
    const st = await getDriverStandings(2026);
    last = new Map(st.standings.map((d) => [d.Driver.driverId, { pos: d.positionText, points: d.points }]));
    const c = (await getChampions()).find((x) => x.season === 2026 && !x.live);
    champ = c?.driverId || null;
  } catch { /* the page works without last season's numbers */ }

  const opener = s.rounds[0];
  const sprints = s.rounds.filter((r) => r.sprint);
  const countries = 22;

  return (
    <div className="grid gap-5">
      {/* hero */}
      <section className="relative overflow-hidden rounded-[6px] border border-line bg-panel">
        <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(900px 400px at 100% 0%, rgba(225,6,0,0.28), transparent 60%), linear-gradient(115deg, transparent 55%, rgba(225,6,0,0.08) 55%, rgba(225,6,0,0.08) 62%, transparent 62%)" }} />
        <div className="display pointer-events-none absolute -bottom-10 -right-4 select-none text-[220px] font-bold leading-none text-white/[0.04] sm:text-[300px]" style={{ fontWeight: 800 }} aria-hidden>2027</div>
        <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
          <div>
            <p className="text-sm font-semibold text-accent">Coming next</p>
            <h1 className="display mt-1 text-6xl font-bold uppercase sm:text-8xl" style={{ fontWeight: 800 }}>The 2027 season</h1>
            <p className="mt-3 max-w-xl text-ink-2">
              {s.rounds.length} Grands Prix in {countries} countries, {sprints.length} sprint weekends, and the same 22 drivers across 11 teams. It opens under the lights in Bahrain and closes in Abu Dhabi on {fmtDate(s.rounds[s.rounds.length - 1].race, { day: "numeric", month: "long" })}.
            </p>
          </div>
          <div className="rounded-[6px] border border-line-2 bg-night/70 p-4 backdrop-blur">
            <div className="flex items-center gap-3">
              <CircuitThumb outline={outlineForJolpica(opener.circuit)} size={56} color="var(--color-accent)" />
              <div className="min-w-0">
                <div className="text-xs text-mute">Round 1 · {range(opener.from, opener.race)}</div>
                <div className="truncate text-lg font-bold">{opener.name}</div>
              </div>
            </div>
            <Countdown iso={`${opener.from}T00:00:00Z`} className="mt-3" caption="until the opening weekend" />
            <p className="mt-2 text-xs text-mute">Pre-season testing: {range(s.testing.from, s.testing.to)}, {s.testing.where}.</p>
          </div>
        </div>
      </section>

      {/* what's new */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { k: `${sprints.length}`, t: "sprint weekends", d: "Up from six. Bahrain, Australia, Japan, Monaco and Abu Dhabi host one for the first time." },
          { k: "Monaco", t: "gets a sprint", d: "The first sprint in the principality, with two qualifying sessions on the weekend." },
          { k: "Portugal", t: "returns in June", d: "Portimão's rollercoaster Algarve circuit is back on the calendar." },
          { k: "Türkiye", t: "rejoins in October", d: "Istanbul Park and its famous Turn 8 return between Baku and Singapore." },
        ].map((x) => (
          <div key={x.k} className="panel p-4">
            <div className="display text-4xl font-bold text-accent" style={{ fontWeight: 700 }}>{x.k}</div>
            <div className="font-semibold">{x.t}</div>
            <p className="mt-1 text-sm text-ink-2">{x.d}</p>
          </div>
        ))}
      </div>

      {/* calendar */}
      <Panel title="Calendar" right={<span className="text-xs font-normal text-mute">race weekends · session times are published closer to each event</span>}>
        <ol className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {s.rounds.map((r) => (
            <li key={r.r} className="flex items-center gap-3 bg-panel p-3">
              <span className="display w-8 text-right text-2xl font-bold text-mute" style={{ fontWeight: 700 }}>{r.r}</span>
              <CircuitThumb outline={outlineForJolpica(r.circuit)} size={44} color={NEW_VENUES.has(r.circuit) ? "var(--color-accent)" : "var(--color-ink-2)"} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{r.name.replace(" Grand Prix", "")}</div>
                <div className="truncate text-xs text-mute">{range(r.from, r.race)} · {r.venue}</div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                {r.sprint && <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${NEW_SPRINTS.has(r.circuit) ? "bg-accent text-white" : "border border-line-2 text-ink-2"}`}>{NEW_SPRINTS.has(r.circuit) ? "New sprint" : "Sprint"}</span>}
                {NEW_VENUES.has(r.circuit) && <span className="rounded border border-accent/60 px-1.5 py-0.5 text-[10px] font-bold text-accent">Returns</span>}
              </div>
            </li>
          ))}
        </ol>
      </Panel>

      {/* grid */}
      <Panel title="The grid" right={<span className="text-xs font-normal text-mute">with each driver&apos;s 2026 championship finish</span>}>
        <div className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {s.teams.map((t) => {
            const c = `#${teamColor(t.id)}`;
            return (
              <div key={t.id} className="relative bg-panel p-4">
                <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: c }} />
                <div className="text-xs font-semibold" style={{ color: c }}>{t.name}</div>
                <div className="mt-2 grid gap-1.5">
                  {t.drivers.map((d) => {
                    const prev = last.get(d.id);
                    return (
                      <Link key={d.id} href={`/drivers/${d.id}`} className="flex items-center justify-between gap-2 hover:underline">
                        <span className="truncate font-semibold">{d.name}</span>
                        <span className="flex shrink-0 items-center gap-1.5 text-xs">
                          {champ === d.id && <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-bold text-white">Champion</span>}
                          <span className="num text-mute">{prev ? `P${prev.pos} in 2026` : ""}</span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <p className="text-xs text-mute">
        Calendar and line-ups as announced in late 2026; they can still change. Sources:{" "}
        {s.sources.map((x, i) => (
          <span key={x.href}>{i ? ", " : ""}<a href={x.href} target="_blank" rel="noreferrer" className="underline decoration-line-2 hover:text-ink-2">{x.label}</a></span>
        ))}.
      </p>
    </div>
  );
}
