import { PageShell } from "../components/PageShell";
import { SectionHeading } from "../components/SectionHeading";
import { useDashboard } from "../hooks/useDashboard";
import { LeaderboardTable } from "../components/LeaderboardTable";
import { EventFeed } from "../components/EventFeed";
import { TelemetryBars } from "../components/TelemetryBars";
import { GlassCard } from "../components/GlassCard";
import { Skeleton } from "../components/Skeleton";
import { useDashboardContext } from "../hooks/useDashboardContext";
import { useDashboardStore } from "../store/useDashboardStore";
import { useEffect } from "react";
import { RaceSessionSelector } from "../components/RaceSessionSelector";
import { MeetingCatalog } from "../types";

export default function HomePage() {
  const { selectedSession, selectedMeeting, setSelectedMeeting, setSelectedSession } = useDashboardStore();
  const { data: context } = useDashboardContext(selectedSession);

  useEffect(() => {
    if (!selectedSession && context?.session?.session_key) {
      setSelectedSession(context.session.session_key);
    }
    if (!selectedMeeting && context?.session?.meeting_key) {
      setSelectedMeeting(context.session.meeting_key);
    }
  }, [context, selectedMeeting, selectedSession, setSelectedMeeting, setSelectedSession]);

  const activeSession = selectedSession || context?.session?.session_key;
  const { data, isLoading } = useDashboard(activeSession);
  const catalog = context?.catalog || [];

  const handleMeetingChange = (meetingKey: number) => {
    const meeting = catalog.find((item: MeetingCatalog) => item.meeting_key === meetingKey);
    setSelectedMeeting(meetingKey);
    setSelectedSession(meeting?.sessions?.[0]?.session_key);
  };

  return (
    <PageShell>
      <section className="grid gap-6 lg:grid-cols-[1.35fr_0.85fr]">
        <div className="glass relative overflow-hidden rounded-[32px] p-8">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,46,99,0.25),transparent_36%),radial-gradient(circle_at_bottom_right,rgba(108,92,231,0.22),transparent_35%)]" />
          <div className="relative space-y-6">
            <SectionHeading
              eyebrow="Race Command Center"
              title={data?.session.session_name || "Loading archived session"}
              description="Historical timing, telemetry, and race control signals unified through a dedicated Node intelligence layer."
            />
            {catalog.length ? (
              <RaceSessionSelector
                catalog={catalog}
                selectedMeeting={selectedMeeting}
                selectedSession={activeSession}
                onMeetingChange={handleMeetingChange}
                onSessionChange={setSelectedSession}
              />
            ) : null}
            <div className="grid gap-4 md:grid-cols-3">
              {isLoading
                ? Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-28" />)
                : [
                    { label: "Country", value: data?.session.country_name },
                    { label: "Circuit", value: data?.session.location },
                    { label: "Fastest Lap", value: String(data?.fastestLap?.lap_duration ?? "--") },
                  ].map((item) => (
                    <div key={item.label} className="rounded-2xl border border-white/8 bg-black/20 p-4">
                      <p className="text-xs uppercase tracking-[0.3em] text-slate-400">{item.label}</p>
                      <p className="mt-3 font-display text-xl uppercase tracking-[0.14em] text-white">{item.value}</p>
                    </div>
                  ))}
            </div>
          </div>
        </div>
        {isLoading ? <Skeleton className="h-[360px]" /> : <LeaderboardTable rows={data?.leaderboard || []} />}
      </section>

      <section className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        {isLoading ? <Skeleton className="h-[320px]" /> : <TelemetryBars rows={data?.telemetry || []} />}
        {isLoading ? <Skeleton className="h-[320px]" /> : <EventFeed events={data?.events || []} />}
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        {["Fastest Lap", "Best Sector", "Highest Speed"].map((label, index) => {
          const keys = ["fastestLap", "bestSector", "highestSpeed"] as const;
          const performer = data?.topPerformers?.[keys[index]] as Record<string, unknown> | undefined;
          return (
            <GlassCard key={label}>
              <p className="text-xs uppercase tracking-[0.32em] text-slate-400">{label}</p>
              <p className="mt-4 font-display text-3xl text-white">
                {performer ? String(performer.driver_number ?? performer.value ?? "--") : "--"}
              </p>
              <p className="mt-2 text-sm text-slate-400">{performer ? JSON.stringify(performer).slice(0, 80) : "Awaiting data"}</p>
            </GlassCard>
          );
        })}
      </section>

      <section className="space-y-4">
        <SectionHeading
          eyebrow="Five-Year Archive"
          title="Recent Race Snapshots"
          description="A quick scan of completed race weekends kept locally so the Command Center always stays populated."
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {(catalog || []).slice(0, 5).map((meeting: MeetingCatalog) => (
            <GlassCard key={meeting.meeting_key} className="min-h-[180px]">
              <p className="text-xs uppercase tracking-[0.28em] text-neon">{new Date(meeting.date_start).getFullYear()}</p>
              <p className="mt-3 font-display text-lg uppercase tracking-[0.14em] text-white">{meeting.country_name}</p>
              <p className="mt-2 text-sm text-slate-300">{meeting.meeting_name}</p>
              <p className="mt-4 text-xs uppercase tracking-[0.24em] text-slate-500">{meeting.location}</p>
            </GlassCard>
          ))}
        </div>
      </section>
    </PageShell>
  );
}
