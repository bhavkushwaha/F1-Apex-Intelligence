import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";

export const useTelemetry = (sessionKey?: number, driverNumber?: number) =>
  useQuery({
    queryKey: ["telemetry", sessionKey, driverNumber],
    queryFn: async () => {
      const { data } = await api.get("/telemetry", {
        params: {
          session_key: sessionKey,
          driver_number: driverNumber,
        },
      });
      return data;
    },
    enabled: Boolean(sessionKey && driverNumber),
    staleTime: 1000 * 60 * 30,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
