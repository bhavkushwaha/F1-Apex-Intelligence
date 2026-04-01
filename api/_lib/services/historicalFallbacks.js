import { fetchOpenF1 } from "./openF1Service.js";
import { withRecentWindow } from "../utils/queryWindow.js";

export const fetchWithWindowFallback = async ({
  resource,
  baseParams,
  session,
  minutesList,
  field = "date",
  ttl = "short",
}) => {
  for (const minutes of minutesList) {
    const rows = await fetchOpenF1(resource, withRecentWindow(baseParams, session, minutes, field), ttl);
    if (rows.length) {
      return rows;
    }
  }

  return [];
};
