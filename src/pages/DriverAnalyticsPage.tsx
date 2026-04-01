import { useEffect } from "react";
import { PageShell } from "../components/PageShell";
import { SectionHeading } from "../components/SectionHeading";
import { GlassCard } from "../components/GlassCard";
import { useDashboardStore } from "../store/useDashboardStore";
import { useDashboardContext } from "../hooks/useDashboardContext";
import { useDrivers } from "../hooks/useDrivers";
import { TelemetryChart } from "../components/TelemetryChart";
import { RaceSessionSelector } from "../components/RaceSessionSelector";
import { Driver, MeetingCatalog } from "../types";

export default function DriverAnalyticsPage() {
  const {
    selectedDriver,
    comparisonDriver,
    selectedSession,
    selectedMeeting,
    setSelectedDriver,
    setComparisonDriver,
    setSelectedSession,
    setSelectedMeeting,
  } =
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
    const hasComparisonDriver = sessionDrivers.some((driver: Driver) => driver.driver_number === comparisonDriver);

    if (sessionDrivers.length && !hasSelectedDriver) {
      setSelectedDriver(sessionDrivers[0].driver_number);
    }

    if (comparisonDriver && !hasComparisonDriver) {
      setComparisonDriver(undefined);
    }
  }, [comparisonDriver, context?.drivers, selectedDriver, setComparisonDriver, setSelectedDriver]);

  const { data } = useDrivers(selectedSession, selectedDriver, comparisonDriver);
  const primaryTelemetry = data?.primary?.telemetry || [];
  const primaryLaps = data?.primary?.laps || [];
  const catalog = context?.catalog || [];

  const handleMeetingChange = (meetingKey: number) => {
    const meeting = catalog.find((item: MeetingCatalog) => item.meeting_key === meetingKey);
    setSelectedMeeting(meetingKey);
    setSelectedSession(meeting?.sessions?.[0]?.session_key);
    setSelectedDriver(undefined);
    setComparisonDriver(undefined);
  };

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Driver Analytics"
        title="Performance Deep Dive"
        description="Inspect lap rhythm, pace delta, and driver behavior with a side-by-side comparison workflow."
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
              setComparisonDriver(undefined);
            }}
          />
        ) : null}
        <div className="grid gap-4 md:grid-cols-3">
        <label className="space-y-2">
          <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Primary Driver</span>
          <select
            className="w-full rounded-2xl border border-white/8 bg-white/5 px-4 py-3 text-white"
            value={selectedDriver ?? ""}
            onChange={(event) => setSelectedDriver(Number(event.target.value))}
          >
            {(context?.drivers || []).map((driver: Driver) => (
              <option key={driver.driver_number} value={driver.driver_number}>
                #{driver.driver_number} · {driver.full_name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-2">
          <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Comparison Driver</span>
          <select
            className="w-full rounded-2xl border border-white/8 bg-white/5 px-4 py-3 text-white"
            value={comparisonDriver ?? ""}
            onChange={(event) => setComparisonDriver(event.target.value ? Number(event.target.value) : undefined)}
          >
            <option value="">None</option>
            {(context?.drivers || []).map((driver: Driver) => (
              <option key={driver.driver_number} value={driver.driver_number}>
                #{driver.driver_number} · {driver.full_name}
              </option>
            ))}
          </select>
        </label>
        <div className="rounded-2xl border border-white/8 bg-white/5 p-4">
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Current Session</p>
          <p className="mt-3 font-display text-xl text-white">{context?.session?.session_name || "Loading"}</p>
          <p className="mt-1 text-sm text-slate-400">{context?.session?.country_name}</p>
        </div>
        </div>
      </GlassCard>

      <section className="grid gap-6 lg:grid-cols-2">
        <TelemetryChart
          title="Lap Time Evolution"
          data={primaryLaps}
          lines={[{ key: "lap_duration", color: "#FF2E63", name: "Lap Time" }]}
        />
        <TelemetryChart
          title="Speed vs Time"
          data={primaryTelemetry}
          lines={[{ key: "speed", color: "#6C5CE7", name: "Speed" }]}
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <TelemetryChart
          title="Throttle vs Brake"
          data={primaryTelemetry}
          lines={[
            { key: "throttle", color: "#FF2E63", name: "Throttle" },
            { key: "brake", color: "#00D1B2", name: "Brake" },
          ]}
        />
        <GlassCard>
          <h3 className="font-display text-lg uppercase tracking-[0.18em] text-white">Driver Header</h3>
          <div className="mt-4 space-y-3 text-sm text-slate-300">
            <p>Driver: {data?.primary?.driver?.full_name || `#${selectedDriver ?? "--"}`}</p>
            <p>Team: {data?.primary?.driver?.team_name || "Unknown"}</p>
            <p>Position: {String(context?.leaderboard?.find((row: Record<string, unknown>) => Number(row.driver_number) === selectedDriver)?.position ?? "--")}</p>
            <p>Comparison Mode: {comparisonDriver ? `Driver #${comparisonDriver}` : "Disabled"}</p>
          </div>
        </GlassCard>
      </section>
    </PageShell>
  );
}
