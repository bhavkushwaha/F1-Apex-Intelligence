import { GlassCard } from "./GlassCard";

export function EventFeed({ events }: { events: Array<Record<string, unknown>> }) {
  return (
    <GlassCard>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-display text-lg uppercase tracking-[0.18em]">Race Control Feed</h3>
        <span className="text-xs uppercase tracking-[0.3em] text-electric">Historical Feed</span>
      </div>
      <div className="space-y-3">
        {events.map((event, index) => (
          <div key={`${event.date}-${index}`} className="rounded-2xl border border-white/5 bg-white/5 p-4">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.25em] text-neon">{String(event.type)}</span>
              <span className="text-xs text-slate-500">{String(event.date ?? "")}</span>
            </div>
            <p className="text-sm text-white">{String(event.message ?? event.category ?? "Track update")}</p>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}
