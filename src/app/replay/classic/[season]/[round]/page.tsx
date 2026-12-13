import type { Metadata } from "next";
import Link from "next/link";
import { getLaps, getPitStops, getRaceResult } from "@/lib/f1";
import { outlineForJolpica } from "@/lib/circuits";
import { parseLap } from "@/lib/format";
import { teamColor } from "@/lib/teams";
import { ClassicReplay, type ClassicData } from "@/components/replay/ClassicReplay";
import { SourceError } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Classic replay" };

export default async function ClassicPage({ params }: { params: Promise<{ season: string; round: string }> }) {
  const { season, round } = await params;
  let data: ClassicData | null = null;
  let error: string | null = null;
  try {
    const [race, laps, pits] = await Promise.all([getRaceResult(season, round), getLaps(season, round), getPitStops(season, round)]);
    if (!race) throw new Error("That race isn't in the archive.");
    const outline = outlineForJolpica(race.Circuit.circuitId);
    if (!laps.length) throw new Error("No lap-by-lap timing exists for this race.");
    const perDriver: Record<string, number[]> = {};
    for (const lap of laps) {
      for (const t of lap.Timings) {
        const sec = parseLap(t.time);
        if (sec == null) continue;
        (perDriver[t.driverId] ||= [])[lap.number - 1] = Math.round(sec * 1000);
      }
    }
    // fill holes (rare) with the driver's median lap so the clock never breaks
    for (const arr of Object.values(perDriver)) {
      const known = arr.filter(Boolean).sort((a, b) => a - b);
      const median = known[Math.floor(known.length / 2)] || 90_000;
      for (let i = 0; i < arr.length; i++) if (!arr[i]) arr[i] = median;
    }
    const results = race.Results || [];
    data = {
      title: `${race.raceName} ${race.season}`,
      subtitle: `Classic replay · ${race.Circuit.circuitName}, ${race.Circuit.Location.country}`,
      totalLaps: Math.max(...results.map((r) => Number(r.laps) || 0), laps.length),
      outline: (outline?.points || circleOutline()) as [number, number][],
      drivers: results
        .filter((r) => perDriver[r.Driver.driverId])
        .map((r) => ({
          id: r.Driver.driverId,
          code: r.Driver.code || r.Driver.familyName.slice(0, 3).toUpperCase(),
          name: `${r.Driver.givenName} ${r.Driver.familyName}`,
          team: r.Constructor.name,
          color: `#${teamColor(r.Constructor.constructorId, r.Constructor.name)}`,
          grid: Number(r.grid) || 0,
          status: r.status,
          finished: r.status === "Finished" || r.status.startsWith("+") || r.status === "Lapped",
        })),
      laps: perDriver,
      pits: pits.map((p) => ({ id: p.driverId, lap: Number(p.lap), duration: parseLap(p.duration) })),
    };
    // a second car of the same team gets a lighter tint so teammates stay distinguishable
    const seen = new Map<string, number>();
    for (const d of data.drivers) {
      const k = (seen.get(d.color) || 0) + 1;
      seen.set(d.color, k);
      if (k === 2) d.color = lighten(d.color);
    }
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-sm text-ink-2">
        <Link href={`/replay?classic=${season}`} className="hover:text-ink">Race replay</Link>
        <span className="text-mute">/</span>
        <Link href={`/race/${season}/${round}`} className="hover:text-ink">{season} round {round}</Link>
      </div>
      {error || !data ? <SourceError message={error || "No data."} /> : <ClassicReplay data={data} />}
    </div>
  );
}

function circleOutline(): [number, number][] {
  return Array.from({ length: 120 }, (_, i) => {
    const a = (i / 120) * Math.PI * 2;
    return [500 + Math.cos(a) * 420, 500 + Math.sin(a) * 300];
  });
}

function lighten(hexColor: string) {
  const c = hexColor.replace("#", "");
  const mix = (i: number) => Math.round(parseInt(c.slice(i, i + 2), 16) + (255 - parseInt(c.slice(i, i + 2), 16)) * 0.45).toString(16).padStart(2, "0");
  return `#${mix(0)}${mix(2)}${mix(4)}`;
}
