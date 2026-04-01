import { MeetingCatalog } from "../types";

interface RaceSessionSelectorProps {
  catalog: MeetingCatalog[];
  selectedMeeting?: number;
  selectedSession?: number;
  onMeetingChange: (meetingKey: number) => void;
  onSessionChange: (sessionKey: number) => void;
}

export function RaceSessionSelector({
  catalog,
  selectedMeeting,
  selectedSession,
  onMeetingChange,
  onSessionChange,
}: RaceSessionSelectorProps) {
  const activeMeeting =
    catalog.find((meeting) => meeting.meeting_key === selectedMeeting) ||
    catalog.find((meeting) => meeting.sessions.some((session) => session.session_key === selectedSession)) ||
    catalog[0];

  const sessions = activeMeeting?.sessions || [];

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="space-y-2">
        <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Grand Prix</span>
        <select
          className="w-full rounded-2xl border border-white/8 bg-white/5 px-4 py-3 text-sm text-white"
          value={activeMeeting?.meeting_key ?? ""}
          onChange={(event) => onMeetingChange(Number(event.target.value))}
        >
          {catalog.map((meeting) => (
            <option key={meeting.meeting_key} value={meeting.meeting_key}>
              {meeting.meeting_name} · {meeting.country_name}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-2">
        <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Session</span>
        <select
          className="w-full rounded-2xl border border-white/8 bg-white/5 px-4 py-3 text-sm text-white"
          value={selectedSession ?? sessions[0]?.session_key ?? ""}
          onChange={(event) => onSessionChange(Number(event.target.value))}
        >
          {sessions.map((session) => (
            <option key={session.session_key} value={session.session_key}>
              {session.session_name} · {new Date(session.date_start).toLocaleDateString()}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
