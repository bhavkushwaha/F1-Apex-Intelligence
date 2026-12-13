import Link from "next/link";
import { getChampions } from "@/lib/f1";
import { outlineForJolpica, outlinePath } from "@/lib/circuits";
import { teamColor } from "@/lib/teams";
import { SEASON_2027 } from "@/data/season2027";
import { LightsOutHero } from "@/components/landing/LightsOutHero";
import { PitBoard } from "@/components/landing/PitBoard";
import { ReactionTest } from "@/components/landing/ReactionTest";
import { CircuitThumb } from "@/components/f1/CircuitThumb";
import { Countdown } from "@/components/f1/Countdown";

export const dynamic = "force-dynamic";

/** What the site does, laid out as a starting grid: the most-used tools start at the front. */
const GRID = [
  { href: "/replay", title: "Race replay", line: "Every car on the track map, lap by lap, with the timing tower, flags, pit stops and tyre strategy. Races from 2023 use real GPS positions; older ones are rebuilt from lap times.", art: "replay" },
  { href: "/telemetry", title: "Telemetry", line: "Put any two drivers' laps on top of each other: speed, throttle, brake and gear, plus a map of who is quicker where.", art: "telemetry" },
  { href: "/pit-wall", title: "Pit wall", line: "The latest race replaying on loop, the podium, both championships and the next session, all on one screen.", art: "pitwall" },
  { href: "/standings", title: "Standings", line: "How the title fight unfolded round by round, for drivers and constructors, in any season.", art: "standings" },
  { href: "/2027", title: "The 2027 season", line: "24 rounds, 10 sprint weekends, Portugal and Türkiye back, and a countdown to the opener.", art: "2027" },
  { href: "/calendar", title: "Calendar", line: "Every weekend with session times in your own time zone and the circuit layout.", art: "calendar" },
  { href: "/drivers", title: "Drivers", line: "Career pages: wins, poles, podiums and points, season by season.", art: "drivers" },
  { href: "/history", title: "History", line: "Every champion since 1950 and the all-time boards for wins, poles and titles.", art: "history" },
] as const;

const CLASSICS = [
  { href: "/replay/classic/2021/22", year: 2021, name: "Abu Dhabi", circuit: "yas_marina", line: "Level on points before the last race. Decided on the final lap." },
  { href: "/replay/classic/2008/18", year: 2008, name: "Brazil", circuit: "interlagos", line: "A title won by one point, in the last corners of the season." },
  { href: "/replay/classic/2012/20", year: 2012, name: "Brazil", circuit: "interlagos", line: "A first-lap spin to last place, and a third title anyway." },
  { href: "/replay/classic/2010/19", year: 2010, name: "Abu Dhabi", circuit: "yas_marina", line: "Four drivers arrived with a shot at the title. The outsider took it." },
] as const;

function Art({ kind }: { kind: (typeof GRID)[number]["art"] }) {
  const c = "var(--color-accent)";
  switch (kind) {
    case "replay": {
      const o = outlineForJolpica("monza");
      return (
        <svg viewBox="-40 -40 1080 1080" className="h-full w-full" aria-hidden>
          <path d={outlinePath(o)} fill="none" stroke="#2c2c33" strokeWidth={40} strokeLinejoin="round" />
          {o && [0.08, 0.11, 0.3, 0.52, 0.55, 0.8].map((f, k) => {
            const p = o.points[Math.floor(f * (o.points.length - 1))];
            return <circle key={k} cx={p[0]} cy={p[1]} r={34} fill={k === 0 ? c : ["#ff8000", "#27f4d2", "#3671c6", "#ffffff", "#e8002d"][k - 1]} />;
          })}
        </svg>
      );
    }
    case "telemetry":
      return (
        <svg viewBox="0 0 200 100" className="h-full w-full" aria-hidden preserveAspectRatio="none">
          <polyline points="0,80 20,30 45,28 55,70 70,72 90,25 120,22 130,60 150,62 175,20 200,18" fill="none" stroke={c} strokeWidth={2.5} />
          <polyline points="0,82 20,34 45,30 57,74 72,70 90,30 120,26 128,66 150,58 175,24 200,22" fill="none" stroke="#ffffff" strokeOpacity={0.7} strokeWidth={2} strokeDasharray="4 3" />
        </svg>
      );
    case "pitwall":
      return (
        <svg viewBox="0 0 200 100" className="h-full w-full" aria-hidden>
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <g key={k}>
              <rect x={10} y={8 + k * 15} width={4} height={11} fill={["#ff8000", "#27f4d2", "#3671c6", "#e8002d", "#ff8000", "#229971"][k]} />
              <rect x={20} y={10 + k * 15} width={40} height={7} rx={1} fill="#2c2c33" />
              <rect x={120 + k * 6} y={10 + k * 15} width={60 - k * 6} height={7} rx={1} fill={k === 0 ? c : "#232329"} />
            </g>
          ))}
        </svg>
      );
    case "standings":
      return (
        <svg viewBox="0 0 200 100" className="h-full w-full" aria-hidden preserveAspectRatio="none">
          <polyline points="0,95 40,75 80,60 120,38 160,22 200,8" fill="none" stroke={c} strokeWidth={2.5} />
          <polyline points="0,95 40,70 80,58 120,46 160,36 200,26" fill="none" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={2} />
          <polyline points="0,95 40,82 80,72 120,64 160,54 200,46" fill="none" stroke="#ffffff" strokeOpacity={0.25} strokeWidth={2} />
        </svg>
      );
    case "2027":
      return <span className="display text-6xl font-extrabold text-accent" style={{ fontWeight: 800 }}>27</span>;
    case "calendar":
      return (
        <svg viewBox="0 0 200 100" className="h-full w-full" aria-hidden>
          {Array.from({ length: 24 }, (_, k) => (
            <circle key={k} cx={14 + (k % 8) * 24.5} cy={22 + Math.floor(k / 8) * 28} r={7} fill={k === 0 ? c : SEASON_2027.rounds[k]?.sprint ? "#5a5a63" : "#2c2c33"} />
          ))}
        </svg>
      );
    case "drivers":
      return <span className="display text-6xl font-extrabold text-ink" style={{ fontWeight: 800 }}>#1</span>;
    case "history":
      return <span className="display text-5xl font-extrabold text-ink" style={{ fontWeight: 800 }}>1950</span>;
  }
}

export default async function Landing() {
  const silverstone = outlinePath(outlineForJolpica("silverstone"));
  let champ: { season: number; driver: string; team: string; color: string } | null = null;
  try {
    const all = await getChampions();
    const c = [...all].reverse().find((x) => !x.live);
    if (c) champ = { season: c.season, driver: c.driver, team: c.team, color: `#${teamColor(c.constructorId)}` };
  } catch { /* the strip still works without it */ }
  const s27 = SEASON_2027;

  return (
    <div className="-mt-4 overflow-x-clip">
      <LightsOutHero track={silverstone} trackName="Silverstone" />

      {/* live strip */}
      <section aria-label="Right now" className="-mx-3 grid border-b border-line bg-night sm:-mx-5 md:grid-cols-3">
        <div className="border-b border-line px-5 py-6 md:border-b-0 md:border-r sm:px-8 lg:px-12">
          <p className="text-xs font-semibold text-mute">Reigning world champion</p>
          {champ ? (
            <Link href="/history" className="mt-2 flex items-center gap-3 hover:opacity-90">
              <span className="h-10 w-1.5 rounded" style={{ background: champ.color }} />
              <span>
                <span className="display block text-3xl font-bold" style={{ fontWeight: 700 }}>{champ.driver}</span>
                <span className="text-sm text-ink-2">{champ.team}, {champ.season}</span>
              </span>
            </Link>
          ) : (
            <p className="mt-2 text-sm text-ink-2">Couldn&apos;t reach the results service. See every champion in <Link href="/history" className="text-accent underline">History</Link>.</p>
          )}
        </div>
        <div className="border-b border-line px-5 py-6 md:border-b-0 md:border-r sm:px-8">
          <p className="text-xs font-semibold text-mute">Next time cars run</p>
          <p className="display mt-2 text-3xl font-bold" style={{ fontWeight: 700 }}>Pre-season testing, Bahrain</p>
          <Countdown iso={`${s27.testing.from}T07:00:00Z`} caption="until the 2027 cars hit the track" className="mt-2" />
        </div>
        <div className="px-5 py-6 sm:px-8">
          <p className="text-xs font-semibold text-mute">Then the season opens</p>
          <p className="display mt-2 text-3xl font-bold" style={{ fontWeight: 700 }}>{s27.rounds[0].name}</p>
          <p className="mt-1 text-sm text-ink-2">Round 1 of {s27.rounds.length}, race day {new Date(`${s27.rounds[0].race}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. <Link href="/2027" className="font-semibold text-accent hover:underline">See the 2027 calendar</Link></p>
        </div>
      </section>

      {/* the starting grid */}
      <section className="mx-auto max-w-6xl px-1 py-20" aria-labelledby="grid-h">
        <h2 id="grid-h" className="display text-4xl font-extrabold uppercase sm:text-5xl lg:text-6xl" style={{ fontWeight: 800 }}>Take your grid slot</h2>
        <p className="mt-3 max-w-[60ch] text-ink-2">Everything on Apex, lined up like a starting grid. The tools fans use most start at the front.</p>
        <ol className="mt-12 grid gap-x-10 gap-y-8 lg:grid-cols-2">
          {GRID.map((g, k) => (
            <li key={g.href} className={k % 2 ? "lg:translate-y-20" : ""}>
              <Link href={g.href} className="group relative block pl-5 pt-5">
                {/* painted grid box: a white line in front and down one side */}
                <span className="absolute left-0 top-0 h-[3px] w-28 bg-white/80 transition-colors group-hover:bg-accent" aria-hidden />
                <span className="absolute left-0 top-0 h-full w-[3px] bg-gradient-to-b from-white/80 to-transparent transition-colors group-hover:from-accent" aria-hidden />
                <div className="flex items-start gap-5">
                  <div className="min-w-0 flex-1">
                    <p className="display text-sm font-bold text-accent">P{k + 1}</p>
                    <h3 className="display mt-1 text-3xl font-bold group-hover:text-white" style={{ fontWeight: 700 }}>{g.title}</h3>
                    <p className="mt-2 max-w-[44ch] text-sm leading-relaxed text-ink-2">{g.line}</p>
                  </div>
                  <div className="hidden h-24 w-32 shrink-0 place-items-center sm:grid rounded border border-line bg-panel p-2 transition-colors group-hover:border-accent/60">
                    <Art kind={g.art} />
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ol>
        <div className="h-20 max-lg:hidden" />
      </section>

      {/* classic races */}
      <section className="-mx-3 border-y border-line bg-night px-3 py-20 sm:-mx-5 sm:px-5" aria-labelledby="classics-h">
        <div className="mx-auto max-w-6xl">
          <h2 id="classics-h" className="display text-4xl font-extrabold uppercase sm:text-5xl lg:text-6xl" style={{ fontWeight: 800 }}>Rewatch a title decider</h2>
          <p className="mt-3 max-w-[60ch] text-ink-2">Four last-race finishes, replayed lap by lap from the official timing.</p>
          <div className="mt-10 grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {CLASSICS.map((r) => (
              <Link key={r.href} href={r.href} className="group flex flex-col bg-bg p-5 transition-colors hover:bg-panel">
                <div className="flex items-center justify-between">
                  <span className="display text-5xl font-extrabold text-ink group-hover:text-accent" style={{ fontWeight: 800 }}>{r.year}</span>
                  <CircuitThumb outline={outlineForJolpica(r.circuit)} size={54} color="#5a5a63" />
                </div>
                <p className="mt-3 font-semibold">{r.name} Grand Prix</p>
                <p className="mt-1 flex-1 text-sm text-ink-2">{r.line}</p>
                <p className="mt-4 text-sm font-semibold text-accent">Play the replay</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* reaction test */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 pt-24 lg:grid-cols-[1fr_1.2fr]" aria-labelledby="react-h">
        <div>
          <h2 id="react-h" className="display text-4xl font-extrabold uppercase sm:text-5xl lg:text-6xl" style={{ fontWeight: 800 }}>Beat the lights</h2>
          <p className="mt-3 max-w-[46ch] text-ink-2">Five red lights, a random pause, then lights out. F1 drivers react in about two tenths of a second. Go before the lights are out and it&apos;s a jump start.</p>
        </div>
        <ReactionTest />
      </section>

      {/* fun facts */}
      <section className="mx-auto max-w-6xl py-24" aria-labelledby="facts-h">
        <h2 id="facts-h" className="display text-center text-4xl font-extrabold uppercase sm:text-5xl lg:text-6xl" style={{ fontWeight: 800 }}>Message from the pit wall</h2>
        <p className="mx-auto mt-3 mb-16 max-w-[52ch] text-center text-ink-2">Teams hang a board over the wall to tell drivers what they need to know. Ours has F1 trivia.</p>
        <PitBoard />
      </section>

      {/* sign-off */}
      <section className="-mx-3 border-t border-line px-3 py-16 text-center sm:-mx-5 sm:px-5">
        <p className="display text-4xl font-extrabold uppercase sm:text-5xl" style={{ fontWeight: 800 }}>The pit wall is open</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/pit-wall" className="btn h-11 px-5 text-base">Open the pit wall</Link>
          <Link href="/replay" className="btn h-11 border border-line-2 bg-transparent px-5 text-base hover:border-ink-2">Pick a race to replay</Link>
        </div>
        <p className="mt-6 text-xs text-mute">Free, no sign-up.</p>
      </section>
    </div>
  );
}
