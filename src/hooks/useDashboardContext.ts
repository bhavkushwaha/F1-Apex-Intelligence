import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";

export const useDashboardContext = (sessionKey?: number) =>
  useQuery({
    queryKey: ["dashboard-context", sessionKey],
    queryFn: async () => {
      const { data } = await api.get("/dashboard/context", {
        params: {
          session_key: sessionKey,
        },
      });
      return data;
    },
    staleTime: 1000 * 60 * 30,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
