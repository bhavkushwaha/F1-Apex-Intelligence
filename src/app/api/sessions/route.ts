import { listMeetings, listSessions } from "@/lib/replay";
import { fail, intParam, json } from "@/lib/http";

export async function GET(req: Request) {
  const year = intParam(new URL(req.url).searchParams.get("year")) || new Date().getUTCFullYear();
  if (year < 2023) return json({ year, meetings: [] }, 3600);
  try {
    const [sessions, meetings] = await Promise.all([listSessions(year), listMeetings(year)]);
    const out = meetings
      .map((m) => ({ ...m, sessions: sessions.filter((s) => s.meeting_key === m.meeting_key) }))
      .filter((m) => m.sessions.length)
      .sort((a, b) => (a.date_start < b.date_start ? 1 : -1));
    return json({ year, meetings: out }, 600);
  } catch (e) {
    return fail(e);
  }
}
