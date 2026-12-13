import Link from "next/link";
import type { Metadata } from "next";
import { listMeetings, listSessions } from "@/lib/replay";
import { getSchedule } from "@/lib/f1";
import { outlineForJolpica, outlineForOpenF1 } from "@/lib/circuits";
import { fmtDate } from "@/lib/format";
import { PageHead, SourceError } from "@/components/ui";
import { CircuitThumb } from "@/components/f1/CircuitThumb";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Race replay" };

const thisYear = new Date().getUTCFullYear();

export default async function ReplayIndex({ searchParams }: { searchParams: Promise<{ year?: string; classic?: string }> }) {
  const sp = await searchParams;
  const year = Math.min(thisYear, Math.max(2023, Number(sp.year) || thisYear));
  const classic = Math.min(2022, Math.max(1996, Number(sp.classic) || 2021));
  const years = Array.from({ length: thisYear - 2022 }, (_, i) => thisYear - i);
  const classicYears = Array.from({ length: 2022 - 1995 }, (_, i) => 2022 - i);

  let modern: { key: number; name: string; date: string; circuit: string; country: string; race?: number; sprint?: number; outline: ReturnType<typeof outlineForOpenF1> }[] = [];
  let modernError: string | null = null;
  try {
    let [sessions, meetings] = await Promise.all([listSessions(year), listMeetings(year)]);
    if (!sessions.some((s) => s.session_name === "Race") && year === thisYear) {
      // early in a season there may be nothing yet
      [sessions, meetings] = await Promise.all([listSessions(year - 1), listMeetings(year - 1)]);
    }
    modern = meetings
      .map((m) => {
        const race = sessions.find((s) => s.meeting_key === m.meeting_key && s.session_name === "Race");
        const sprint = sessions.find((s) => s.meeting_key === m.meeting_key && s.session_name === "Sprint");
        return {
          key: m.meeting_key, name: m.meeting_name, date: race?.date_start || m.date_start, circuit: m.circuit_short_name, country: m.country_name,
          race: race?.session_key, sprint: sprint?.session_key, outline: outlineForOpenF1(m.circuit_short_name, m.location),
        };
      })
      .filter((m) => m.race)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  } catch (e) {
    modernError = e instanceof Error ? e.message : String(e);
  }

  let classicRaces: Awaited<ReturnType<typeof getSchedule>> = [];
  let classicError: string | null = null;
  try {
    classicRaces = await getSchedule(classic);
  } catch (e) {
    classicError = e instanceof Error ? e.message : String(e);
  }

  return (
    <div>
      <PageHead title="Race replay" sub="Watch any race back on the circuit map. From 2023 the cars move on their real GPS positions; earlier races are rebuilt from lap times." />

      <section aria-labelledby="modern">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="modern" className="display text-2xl font-semibold">Full replays with car positions</h2>
          <div className="flex gap-1.5">
            {years.map((y) => <Link key={y} href={`/replay?year=${y}&classic=${classic}`} className="chip" data-active={y === year}>{y}</Link>)}
          </div>
        </div>
        {modernError ? <SourceError message={modernError} /> : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {modern.map((m) => (
              <div key={m.key} className="panel group flex items-center gap-3 p-3 transition-colors hover:border-line-2">
                <CircuitThumb outline={m.outline} size={60} className="shrink-0 transition-[stroke] group-hover:[&_path]:stroke-accent" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{m.name.replace(" Grand Prix", " GP")}</div>
                  <div className="truncate text-xs text-mute">{m.circuit} · {fmtDate(m.date)}</div>
                  <div className="mt-2 flex gap-1.5">
                    <Link href={`/replay/${m.race}`} className="chip h-7 border-accent/60 text-ink">Replay race</Link>
                    {m.sprint && <Link href={`/replay/${m.sprint}`} className="chip h-7">Sprint</Link>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="classic" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="classic" className="display text-2xl font-semibold">Classic replays, 1996 to 2022</h2>
            <p className="text-sm text-ink-2">Rebuilt from official lap times: overtakes, pit stops and retirements, lap by lap.</p>
          </div>
          <form action="/replay" className="flex items-center gap-1.5">
            <input type="hidden" name="year" value={year} />
            <label htmlFor="classic-season" className="text-sm text-ink-2">Season</label>
            <select id="classic-season" name="classic" defaultValue={classic} className="select">
              {classicYears.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <button className="chip h-[2.1rem]" type="submit">Show</button>
          </form>
        </div>
        {classicError ? <SourceError message={classicError} /> : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {classicRaces.map((r) => {
              const outline = outlineForJolpica(r.Circuit.circuitId);
              return (
                <Link key={r.round} href={`/replay/classic/${r.season}/${r.round}`} className="panel group flex items-center gap-3 p-3 transition-colors hover:border-line-2">
                  <CircuitThumb outline={outline} size={52} className="shrink-0 group-hover:[&_path]:stroke-accent" />
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{r.raceName.replace(" Grand Prix", " GP")}</div>
                    <div className="truncate text-xs text-mute">Round {r.round} · {fmtDate(r.date)}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
