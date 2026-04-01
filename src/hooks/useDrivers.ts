import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";

export const useDrivers = (sessionKey?: number, driverNumber?: number, compare?: number) =>
  useQuery({
    queryKey: ["drivers", sessionKey, driverNumber, compare],
    queryFn: async () => {
      const { data } = await api.get(`/driver/${driverNumber}`, {
        params: {
          session_key: sessionKey,
          compare,
        },
      });
      return data;
    },
    enabled: Boolean(sessionKey && driverNumber),
    staleTime: 1000 * 60 * 30,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
