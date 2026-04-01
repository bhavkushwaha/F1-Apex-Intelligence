import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";

export const useSessions = (meetingKey?: number) =>
  useQuery({
    queryKey: ["sessions", meetingKey],
    queryFn: async () => {
      const endpoint = meetingKey ? `/race/${meetingKey}` : "/dashboard";
      const { data } = await api.get(endpoint);
      return meetingKey ? data.sessions : [data.session];
    },
  });
