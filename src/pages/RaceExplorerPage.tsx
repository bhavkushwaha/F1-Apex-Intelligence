import { useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";
import { PageShell } from "../components/PageShell";
import { SectionHeading } from "../components/SectionHeading";
import { GlassCard } from "../components/GlassCard";

export default function RaceExplorerPage() {
  const { meetingId, sessionId } = useParams();

  const activeMeeting = Number(meetingId);
  const { data: meetingsData } = useQuery({
    queryKey: ["meetings"],
    queryFn: async () => (await api.get("/race")).data,
  });

  const { data } = useQuery({
    queryKey: ["race", activeMeeting],
    queryFn: async () => (await api.get(`/race/${activeMeeting}`)).data,
    enabled: Boolean(activeMeeting),
  });

  const { data: replay } = useQuery({
    queryKey: ["session-replay", sessionId],
    queryFn: async () => (await api.get(`/race/session/${sessionId}`)).data,
    enabled: Boolean(sessionId),
  });

  const sessions = useMemo(() => data?.sessions || [], [data]);

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Race Explorer"
        title={data?.meeting?.meeting_name || "Weekend Browser"}
        description="Move across meetings, inspect sessions, and replay race control flow on a dense event timeline."
      />

      <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <GlassCard>
          <h3 className="mb-4 font-display text-lg uppercase tracking-[0.18em]">
            {activeMeeting ? "Grand Prix Sessions" : "Grand Prix Cards"}
          </h3>
          <div className="grid gap-3">
            {activeMeeting
              ? sessions.map((session: Record<string, unknown>) => (
                  <Link
                    key={String(session.session_key)}
                    to={`/session/${String(session.session_key)}`}
                    className="rounded-2xl border border-white/8 bg-white/5 p-4 transition hover:border-neon/40 hover:bg-white/10"
                  >
                    <p className="font-display text-base uppercase tracking-[0.15em] text-white">{String(session.session_name)}</p>
                    <p className="mt-1 text-sm text-slate-400">{String(session.date_start)}</p>
                  </Link>
                ))
              : (meetingsData?.meetings || []).map((meeting: Record<string, unknown>) => (
                  <Link
                    key={String(meeting.meeting_key)}
                    to={`/race/${String(meeting.meeting_key)}`}
                    className="rounded-2xl border border-white/8 bg-white/5 p-4 transition hover:border-neon/40 hover:bg-white/10"
                  >
                    <p className="font-display text-base uppercase tracking-[0.15em] text-white">{String(meeting.meeting_name)}</p>
                    <p className="mt-1 text-sm text-slate-400">
                      {String(meeting.country_name ?? "")} · {String(meeting.date_start ?? "")}
                    </p>
                  </Link>
                ))}
          </div>
        </GlassCard>

        <GlassCard>
          <h3 className="mb-4 font-display text-lg uppercase tracking-[0.18em]">Timeline Playback</h3>
          <div className="space-y-3">
            {(replay?.events || []).length ? (
              (replay?.events || []).slice(0, 18).map((event: Record<string, unknown>, index: number) => (
                <div key={`${event.date}-${index}`} className="relative rounded-2xl border border-white/8 bg-white/5 p-4 pl-8">
                  <span className="absolute left-3 top-5 h-2 w-2 rounded-full bg-neon" />
                  <p className="text-xs uppercase tracking-[0.25em] text-slate-400">{String(event.date)}</p>
                  <p className="mt-2 text-sm text-white">{String(event.message ?? event.category ?? "Track control event")}</p>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 p-6 text-sm text-slate-400">
                Select a Grand Prix card, then a session, to inspect the replay timeline.
              </div>
            )}
          </div>
        </GlassCard>
      </section>
    </PageShell>
  );
}
