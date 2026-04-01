import { GlassCard } from "./GlassCard";

export function LeaderboardTable({ rows }: { rows: Array<Record<string, unknown>> }) {
  return (
    <GlassCard className="overflow-hidden">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-display text-lg uppercase tracking-[0.18em]">Top 10 Leaderboard</h3>
        <span className="text-xs uppercase tracking-[0.3em] text-neon">Historical Snapshot</span>
      </div>
      <div className="space-y-3">
        {rows.map((row) => (
          <div key={String(row.driver_number)} className="grid grid-cols-[48px_1fr_80px] items-center gap-4 rounded-2xl bg-white/5 px-4 py-3">
            <span className="font-display text-lg text-white">{String(row.position ?? "-")}</span>
            <div>
              <p className="text-sm font-semibold text-white">Driver #{String(row.driver_number)}</p>
              <p className="text-xs text-slate-400">Gap {String(row.gap_to_leader ?? "n/a")}</p>
            </div>
            <span className="text-right text-sm text-neon">{String(row.interval ?? "--")}</span>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}
