import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";
import { DashboardResponse } from "../types";

export const useDashboard = (sessionKey?: number) =>
  useQuery({
    queryKey: ["dashboard", sessionKey],
    queryFn: async () => {
      const { data } = await api.get<DashboardResponse>("/dashboard", {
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
