import Link from "next/link";
import type { Metadata } from "next";
import { getDriverStandings } from "@/lib/f1";
import { listSessions } from "@/lib/replay";
import { openf1, TTL } from "@/lib/openf1";
import { teamColor } from "@/lib/teams";
import { hex } from "@/lib/format";
import { PageHead, SourceError } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Drivers" };

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export default async function Drivers() {
  let error: string | null = null;
  let standings: Awaited<ReturnType<typeof getDriverStandings>>["standings"] = [];
  let ofDrivers: Row[] = [];
  try {
    standings = (await getDriverStandings("current")).standings;
    const year = new Date().getUTCFullYear();
    let race = (await listSessions(year)).filter((s) => s.session_name === "Race").at(-1);
    if (!race) race = (await listSessions(year - 1)).filter((s) => s.session_name === "Race").at(-1);
    if (race) ofDrivers = await openf1<Row>("drivers", { session_key: race.session_key }, TTL.day);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <div>
      <PageHead title="Drivers" sub="This season's grid. Open a driver for their whole career." />
      {error ? <SourceError message={error} /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {standings.map((s) => {
            const of = ofDrivers.find((d) => String(d.driver_number) === s.Driver.permanentNumber || d.name_acronym === s.Driver.code);
            const c = of?.team_colour ? hex(of.team_colour) : `#${teamColor(s.Constructors[0]?.constructorId)}`;
            return (
              <Link key={s.Driver.driverId} href={`/drivers/${s.Driver.driverId}`} className="panel group relative flex h-36 overflow-hidden transition-colors hover:border-line-2">
                <div className="absolute inset-0 opacity-60" style={{ background: `linear-gradient(115deg, ${c}40 0%, transparent 55%)` }} />
                <span className="display pointer-events-none absolute -bottom-6 right-24 text-[120px] font-bold leading-none opacity-[0.07]" style={{ fontWeight: 800 }}>{s.Driver.permanentNumber}</span>
                <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="text-xs text-ink-2">{s.Constructors[0]?.name}</div>
                    <div className="truncate text-sm">{s.Driver.givenName}</div>
                    <div className="display truncate text-3xl font-bold uppercase group-hover:text-white" style={{ fontWeight: 700 }}>{s.Driver.familyName}</div>
                  </div>
                  <div className="flex gap-4 text-xs">
                    <span><span className="text-mute">P</span><span className="num font-bold">{s.position || s.positionText}</span></span>
                    <span><span className="num font-bold">{s.points}</span> <span className="text-mute">pts</span></span>
                    <span><span className="num font-bold">{s.wins}</span> <span className="text-mute">wins</span></span>
                  </div>
                </div>
                {of?.headshot_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={of.headshot_url} alt="" className="relative z-10 h-full w-28 shrink-0 object-cover object-top" loading="lazy" />
                )}
                <span className="absolute bottom-0 left-0 h-[3px] w-full" style={{ background: c }} />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
