import Link from "next/link";
import type { Metadata } from "next";
import { getSchedule, getSeasonResults, getSeasons, sessionIso, type JRace } from "@/lib/f1";
import { currentYear } from "@/lib/jolpica";
import { outlineForJolpica } from "@/lib/circuits";
import { teamColor } from "@/lib/teams";
import { fmtDate } from "@/lib/format";
import { PageHead, SeasonPicker, SourceError } from "@/components/ui";
import { CircuitThumb } from "@/components/f1/CircuitThumb";
import { LocalTime } from "@/components/f1/LocalTime";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Calendar" };

const SESSIONS: [keyof JRace, string][] = [
  ["FirstPractice", "Practice 1"], ["SecondPractice", "Practice 2"], ["ThirdPractice", "Practice 3"],
  ["SprintQualifying", "Sprint qualifying"], ["SprintShootout", "Sprint shootout"], ["Sprint", "Sprint"], ["Qualifying", "Qualifying"],
];

export default async function Calendar({ searchParams }: { searchParams: Promise<{ season?: string }> }) {
  const sp = await searchParams;
  const season = Math.min(currentYear() + 1, Math.max(1950, Number(sp.season) || currentYear()));
  let races: JRace[] = [], results: JRace[] = [], seasons: number[] = [], error: string | null = null;
  try {
    [races, results, seasons] = await Promise.all([getSchedule(season), getSeasonResults(season), getSeasons()]);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  const now = Date.now();
  const nextIdx = races.findIndex((r) => new Date(sessionIso(r) || r.date).getTime() > now);

  return (
    <div>
      <PageHead title={`${season} calendar`} sub="Session times are shown in your own time zone.">
        {seasons.length > 0 && <SeasonPicker seasons={[...(seasons[0] < currentYear() + 1 ? [currentYear() + 1] : []), ...seasons]} value={season} base="/calendar" />}
      </PageHead>
      {error ? <SourceError message={error} /> : races.length === 0 ? (
        <div className="panel p-6 text-sm text-ink-2">The {season} calendar hasn&apos;t been published to the archive yet.</div>
      ) : (
        <ol className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
          {races.map((r, i) => {
            const res = results.find((x) => x.round === r.round)?.Results?.[0];
            const isNext = i === nextIdx;
            const past = new Date(sessionIso(r) || r.date).getTime() < now;
            return (
              <li key={r.round} className={`panel flex gap-4 p-4 ${isNext ? "border-purple/70 shadow-[0_0_0_1px_rgba(177,92,255,0.35)]" : ""} ${past ? "" : ""}`}>
                <div className="flex w-12 shrink-0 flex-col items-center">
                  <span className="text-[10px] text-mute">Round</span>
                  <span className="display text-3xl font-bold" style={{ fontWeight: 700 }}>{r.round}</span>
                  <CircuitThumb outline={outlineForJolpica(r.Circuit.circuitId)} size={48} className="mt-2" color={isNext ? "var(--color-purple)" : past ? "var(--color-mute)" : "var(--color-ink-2)"} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold">{r.raceName}</h2>
                      <div className="truncate text-xs text-mute">{r.Circuit.circuitName}, {r.Circuit.Location.locality}, {r.Circuit.Location.country}</div>
                    </div>
                    {isNext && <span className="shrink-0 rounded bg-purple px-2 py-0.5 text-xs font-bold text-white">Next</span>}
                    {r.Sprint && <span className="shrink-0 rounded border border-line-2 px-2 py-0.5 text-[11px] text-ink-2">Sprint weekend</span>}
                  </div>
                  {res ? (
                    <div className="mt-3 flex items-center justify-between gap-2 text-sm">
                      <span className="inline-flex items-center gap-2">
                        <span className="stripe" style={{ background: `#${teamColor(res.Constructor.constructorId)}` }} />
                        <span className="text-mute">Winner</span>
                        <Link href={`/drivers/${res.Driver.driverId}`} className="font-semibold hover:underline">{res.Driver.givenName} {res.Driver.familyName}</Link>
                      </span>
                      <Link href={`/race/${r.season}/${r.round}`} className="text-xs font-semibold text-purple hover:underline">Race report</Link>
                    </div>
                  ) : (
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                      {SESSIONS.map(([k, label]) => {
                        const s = r[k] as { date: string; time?: string } | undefined;
                        return s ? (
                          <div key={k} className="flex justify-between gap-2"><dt className="text-mute">{label}</dt><dd className="num text-ink-2">{s.time ? <LocalTime iso={`${s.date}T${s.time}`} /> : fmtDate(s.date)}</dd></div>
                        ) : null;
                      })}
                      <div className="flex justify-between gap-2 font-semibold"><dt className="text-ink">Race</dt><dd className="num text-ink">{r.time ? <LocalTime iso={`${r.date}T${r.time}`} /> : fmtDate(r.date)}</dd></div>
                    </dl>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
