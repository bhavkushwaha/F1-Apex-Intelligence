const toIso = (value) => new Date(value).toISOString();

const getSessionReferenceTime = (session) => {
  const now = Date.now();
  const sessionEnd = new Date(session?.date_end || now).getTime();
  const sessionStart = new Date(session?.date_start || now).getTime();

  if (Number.isFinite(sessionEnd) && sessionEnd <= now) {
    return sessionEnd;
  }

  if (Number.isFinite(sessionStart) && sessionStart <= now) {
    return now;
  }

  return Number.isFinite(sessionStart) ? sessionStart : now;
};

export const getRecentWindowStart = (session, minutes) => {
  const sessionStart = new Date(session?.date_start || Date.now()).getTime();
  const end = getSessionReferenceTime(session);
  const windowStart = end - minutes * 60 * 1000;
  return toIso(Math.max(sessionStart, windowStart));
};

export const withRecentWindow = (params, session, minutes, field = "date") => ({
  ...params,
  [`${field}>=`]: getRecentWindowStart(session, minutes),
});
