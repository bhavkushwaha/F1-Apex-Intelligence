import champions from "../data/history.json";
import records from "../data/records.json";
import { PageShell } from "../components/PageShell";
import { SectionHeading } from "../components/SectionHeading";
import { GlassCard } from "../components/GlassCard";
import { useDashboard } from "../hooks/useDashboard";

export default function HistoryPage() {
  const { data } = useDashboard();
  const sortedChampions = [...champions].sort((left, right) => right.year - left.year);
  const championCount = new Set(sortedChampions.map((champion) => champion.driver)).size;

  return (
    <PageShell>
      <SectionHeading
        eyebrow="History"
        title="Championship Archive"
        description="A curated historical layer that blends static championship context with archived OpenF1 session overlays."
      />
      <section className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <GlassCard>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <h3 className="font-display text-lg uppercase tracking-[0.18em]">Champions Timeline</h3>
            <p className="text-xs uppercase tracking-[0.25em] text-slate-400">
              {champions.length} seasons · {championCount} champions
            </p>
          </div>
          <div className="grid max-h-[920px] gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
            {sortedChampions.map((champion) => (
              <div key={champion.year} className="rounded-2xl border border-white/8 bg-white/5 p-4">
                <p className="font-display text-xl text-white">{champion.year}</p>
                <p className="text-sm text-slate-300">{champion.driver}</p>
                <p className="text-xs uppercase tracking-[0.24em] text-neon">{champion.team}</p>
              </div>
            ))}
          </div>
        </GlassCard>
        <div className="space-y-6">
          <GlassCard>
            <h3 className="mb-4 font-display text-lg uppercase tracking-[0.18em]">Records</h3>
            <div className="space-y-3 text-sm text-slate-300">
              <p>Most wins: {records.wins.driver} ({records.wins.value})</p>
              <p>Most poles: {records.poles.driver} ({records.poles.value})</p>
              <p>Most fastest laps: {records.fastestLaps.driver} ({records.fastestLaps.value})</p>
            </div>
          </GlassCard>
          <GlassCard>
            <h3 className="mb-4 font-display text-lg uppercase tracking-[0.18em]">Era Comparison</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl bg-white/5 p-4">
                <p className="text-xs uppercase tracking-[0.25em] text-slate-400">V8 Era</p>
                <p className="mt-2 text-sm text-slate-300">High-revving engines, refueling strategy, reduced hybrid complexity.</p>
              </div>
              <div className="rounded-2xl bg-white/5 p-4">
                <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Hybrid Era</p>
                <p className="mt-2 text-sm text-slate-300">Energy deployment, tire conservation, and telemetry-driven race models.</p>
              </div>
            </div>
          </GlassCard>
          <GlassCard>
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Archive Overlay</p>
            <p className="mt-3 font-display text-xl text-white">{data?.session.session_name || "Loading session"}</p>
            <p className="mt-2 text-sm text-slate-300">Archived OpenF1 session data layered onto the timeline for context.</p>
          </GlassCard>
        </div>
      </section>
    </PageShell>
  );
}
