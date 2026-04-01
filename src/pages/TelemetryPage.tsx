import { useEffect } from "react";
import { useDashboardStore } from "../store/useDashboardStore";
import { useDashboardContext } from "../hooks/useDashboardContext";
import { useTelemetry } from "../hooks/useTelemetry";
import { PageShell } from "../components/PageShell";
import { SectionHeading } from "../components/SectionHeading";
import { TrackMap } from "../components/TrackMap";
import { GlassCard } from "../components/GlassCard";
import { TelemetryChart } from "../components/TelemetryChart";
import { RaceSessionSelector } from "../components/RaceSessionSelector";
import { Driver, MeetingCatalog } from "../types";

export default function TelemetryPage() {
  const { selectedSession, selectedDriver, selectedMeeting, setSelectedSession, setSelectedDriver, setSelectedMeeting } =
    useDashboardStore();
  const { data: context } = useDashboardContext(selectedSession);

  useEffect(() => {
    if (!selectedSession && context?.session?.session_key) {
      setSelectedSession(context.session.session_key);
    }
    if (!selectedMeeting && context?.session?.meeting_key) {
      setSelectedMeeting(context.session.meeting_key);
    }
  }, [context, selectedMeeting, selectedSession, setSelectedMeeting, setSelectedSession]);

  useEffect(() => {
    const sessionDrivers = context?.drivers || [];
    const hasSelectedDriver = sessionDrivers.some((driver: Driver) => driver.driver_number === selectedDriver);
    if (sessionDrivers.length && !hasSelectedDriver) {
      setSelectedDriver(sessionDrivers[0].driver_number);
    }
  }, [context?.drivers, selectedDriver, setSelectedDriver]);

  const { data } = useTelemetry(selectedSession, selectedDriver);
  const latestTelemetry = data?.telemetry?.at(-1);
  const fallbackApplied = Boolean(data?.fallback_applied);
  const resolvedDriver = data?.resolved_driver_number;
  const catalog = context?.catalog || [];

  const handleMeetingChange = (meetingKey: number) => {
    const meeting = catalog.find((item: MeetingCatalog) => item.meeting_key === meetingKey);
    setSelectedMeeting(meetingKey);
    setSelectedSession(meeting?.sessions?.[0]?.session_key);
    setSelectedDriver(undefined);
  };

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Flagship"
        title="Telemetry Archive"
        description="Track map, car telemetry, radio traffic, and weather conditions replayed from completed sessions."
      />

      <GlassCard className="space-y-4">
        {catalog.length ? (
          <RaceSessionSelector
            catalog={catalog}
            selectedMeeting={selectedMeeting}
            selectedSession={selectedSession}
            onMeetingChange={handleMeetingChange}
            onSessionChange={(sessionKey) => {
              setSelectedSession(sessionKey);
              setSelectedDriver(undefined);
            }}
          />
        ) : null}
        <label className="space-y-2">
          <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Driver</span>
          <select
            className="w-full rounded-2xl border border-white/8 bg-white/5 px-4 py-3 text-white"
            value={selectedDriver ?? ""}
            onChange={(event) => setSelectedDriver(Number(event.target.value))}
          >
            {(context?.drivers || []).map((driver: Driver) => (
              <option key={driver.driver_number} value={driver.driver_number}>
                #{driver.driver_number} - {driver.full_name}
              </option>
            ))}
          </select>
        </label>
      </GlassCard>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <TrackMap points={data?.track || []} />
        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg uppercase tracking-[0.18em]">Telemetry Panel</h3>
            <span className="text-xs uppercase tracking-[0.3em] text-neon">Driver #{resolvedDriver ?? selectedDriver ?? "--"}</span>
          </div>
          {fallbackApplied ? (
            <div className="rounded-2xl border border-amber-400/20 bg-amber-400/10 p-3 text-sm text-amber-100">
              No telemetry was available for Driver #{selectedDriver}. Showing the nearest available race data from Driver #{resolvedDriver}.
            </div>
          ) : null}
          <div className="grid gap-4 md:grid-cols-2">
            {[
              { label: "Speed", value: `${latestTelemetry?.speed ?? "--"} km/h` },
              { label: "Gear", value: String(latestTelemetry?.n_gear ?? "--") },
              { label: "Throttle", value: `${latestTelemetry?.throttle ?? "--"}%` },
              { label: "DRS", value: Number(latestTelemetry?.drs ?? 0) > 0 ? "Open" : "Closed" },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl bg-white/5 p-4">
                <p className="text-xs uppercase tracking-[0.28em] text-slate-400">{item.label}</p>
                <p className="mt-3 font-display text-2xl text-white">{item.value}</p>
              </div>
            ))}
          </div>
          <div className="space-y-3">
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Driver Radio</p>
            {(data?.radio || []).slice(-4).map((item: Record<string, unknown>, index: number) => (
              <div key={`${item.date}-${index}`} className="rounded-2xl border border-white/8 bg-white/5 p-4 text-sm text-slate-300">
                {String(item.recording_url ?? "Radio clip available")}
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <TelemetryChart
          title="Speed / Throttle Trace"
          data={data?.telemetry || []}
          lines={[
            { key: "speed", color: "#FF2E63", name: "Speed" },
            { key: "throttle", color: "#6C5CE7", name: "Throttle" },
          ]}
        />
        <GlassCard>
          <h3 className="mb-4 font-display text-lg uppercase tracking-[0.18em]">Weather Overlay</h3>
          <div className="space-y-3">
            {(data?.weather || []).slice(-4).map((item: Record<string, unknown>, index: number) => (
              <div key={`${item.date}-${index}`} className="rounded-2xl border border-white/8 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-[0.25em] text-slate-400">{String(item.date)}</p>
                <p className="mt-2 text-sm text-white">
                  Air {String(item.air_temperature ?? "--")}C / Track {String(item.track_temperature ?? "--")}C / Wind {String(item.wind_speed ?? "--")}
                </p>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </PageShell>
  );
}
