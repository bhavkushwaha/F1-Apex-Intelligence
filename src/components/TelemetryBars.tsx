import { GlassCard } from "./GlassCard";

export function TelemetryBars({ rows }: { rows: Array<Record<string, unknown>> }) {
  return (
    <GlassCard>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-display text-lg uppercase tracking-[0.18em]">Telemetry Snapshot</h3>
        <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Speed / Throttle / DRS</span>
      </div>
      <div className="space-y-4">
        {rows.slice(0, 5).map((row) => {
          const speed = Number(row.speed ?? 0);
          const throttle = Number(row.throttle ?? 0);
          const drs = Boolean(row.drs);
          return (
            <div key={String(row.driver_number)} className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-white">Driver #{String(row.driver_number)}</span>
                <span className="text-slate-400">{speed} km/h</span>
              </div>
              <div className="h-2 rounded-full bg-white/5">
                <div className="h-2 rounded-full bg-neon" style={{ width: `${Math.min(speed / 3.6, 100)}%` }} />
              </div>
              <div className="flex items-center gap-3 text-xs uppercase tracking-[0.2em] text-slate-400">
                <span>Throttle {throttle}%</span>
                <span className={drs ? "text-electric" : "text-slate-500"}>{drs ? "DRS Open" : "DRS Closed"}</span>
              </div>
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
}
