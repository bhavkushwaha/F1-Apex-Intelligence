export const toTimestamp = (value) => {
  if (!value) return null;
  const date = new Date(value);
  const time = date.getTime();
  return Number.isNaN(time) ? null : time;
};

export const normalizeTimestamp = (value, baseline) => {
  const timestamp = toTimestamp(value);
  if (!timestamp) return null;
  return baseline ? timestamp - baseline : timestamp;
};

export const normalizeRows = (rows, key = "date", baseline) =>
  rows
    .map((row) => ({
      ...row,
      normalized_timestamp: normalizeTimestamp(row[key], baseline),
    }))
    .sort((a, b) => (a.normalized_timestamp || 0) - (b.normalized_timestamp || 0));

export const resolveBaseline = (...collections) => {
  const timestamps = collections
    .flat()
    .map((row) => toTimestamp(row?.date || row?.date_start || row?.session_start_date || row?.lap_start_time))
    .filter(Boolean);

  return timestamps.length ? Math.min(...timestamps) : null;
};
