import { fetchMany, fetchOpenF1 } from "../services/openF1Service.js";
import { normalizeRows, resolveBaseline } from "../utils/time.js";
import { withRecentWindow } from "../utils/queryWindow.js";
import { getFallbackMeetings } from "../services/localFallbackService.js";

const isCompleted = (item) => {
  const reference = new Date(item.date_end || item.date_start).getTime();
  return Number.isFinite(reference) && reference <= Date.now();
};

const isRaceSession = (session) =>
  /race/i.test(String(session?.session_name || "")) || /race/i.test(String(session?.session_type || ""));

export const listMeetings = async (_req, res) => {
  const currentYear = new Date().getUTCFullYear();
  const [currentYearMeetings, previousYearMeetings] = await fetchMany([
    { resource: "meetings", params: { year: currentYear }, ttl: "long" },
    { resource: "meetings", params: { year: currentYear - 1 }, ttl: "long" },
  ]);
  const now = Date.now();
  const meetings = [...currentYearMeetings, ...previousYearMeetings].filter((meeting) => {
    const start = new Date(meeting.date_start).getTime();
    return Number.isFinite(start) && start <= now;
  });

  const sortedMeetings = meetings.sort((left, right) => new Date(right.date_start).getTime() - new Date(left.date_start).getTime());
  res.json({
    meetings: sortedMeetings.length ? sortedMeetings : getFallbackMeetings(),
  });
};

export const getRaceExplorer = async (req, res) => {
  const meetingKey = req.params.id;
  const [meetingRows, sessions] = await fetchMany([
    { resource: "meetings", params: { meeting_key: meetingKey }, ttl: "long" },
    { resource: "sessions", params: { meeting_key: meetingKey }, ttl: "medium" },
  ]);
  const completedSessions = sessions
    .filter(isCompleted)
    .sort((left, right) => new Date(left.date_start).getTime() - new Date(right.date_start).getTime());
  const raceSession = completedSessions.find(isRaceSession) || completedSessions.at(-1) || null;

  res.json({
    meeting: meetingRows[0] || null,
    sessions: completedSessions,
    raceSession,
  });
};

export const getSessionReplay = async (req, res) => {
  const sessionKey = req.params.id;
  const [sessionRows] = await fetchMany([
    { resource: "sessions", params: { session_key: sessionKey }, ttl: "medium" },
  ]);
  const session = sessionRows[0] || null;
  const [events] = await fetchMany([
    { resource: "race_control", params: withRecentWindow({ session_key: sessionKey }, session, 120), ttl: "short" },
  ]);

  res.json({
    session,
    events: normalizeRows(events, "date", resolveBaseline(events)),
  });
};
