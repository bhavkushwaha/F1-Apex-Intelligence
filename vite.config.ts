import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import {
  getDashboard,
  getDashboardContext,
  getDriverAnalytics,
  getMeetings,
  getRaceExplorer,
  getSessionReplay,
  getTelemetry,
} from "./api/_lib/queryHandlers.js";

const devApiPlugin = () => ({
  name: "dev-api-plugin",
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      try {
        const origin = `http://${req.headers.host || "localhost:5173"}`;
        const url = new URL(req.url || "/", origin);
        const { pathname, searchParams } = url;

        const sendJson = (payload: unknown, status = 200) => {
          res.statusCode = status;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(payload));
        };

        if (req.method !== "GET" || !pathname.startsWith("/api/")) {
          return next();
        }

        if (pathname === "/api/dashboard/context") {
          return sendJson(await getDashboardContext(searchParams.get("session_key") || "latest"));
        }

        if (pathname === "/api/dashboard") {
          return sendJson(await getDashboard(searchParams.get("session_key") || "latest"));
        }

        if (pathname === "/api/telemetry") {
          return sendJson(await getTelemetry(searchParams.get("session_key"), searchParams.get("driver_number")));
        }

        if (pathname === "/api/race") {
          return sendJson({ meetings: await getMeetings() });
        }

        const raceSessionMatch = pathname.match(/^\/api\/race\/session\/([^/]+)$/);
        if (raceSessionMatch) {
          return sendJson(await getSessionReplay(raceSessionMatch[1]));
        }

        const raceMatch = pathname.match(/^\/api\/race\/([^/]+)$/);
        if (raceMatch) {
          return sendJson(await getRaceExplorer(raceMatch[1]));
        }

        const driverMatch = pathname.match(/^\/api\/driver\/([^/]+)$/);
        if (driverMatch) {
          return sendJson(
            await getDriverAnalytics(
              searchParams.get("session_key"),
              driverMatch[1],
              searchParams.get("compare") || null
            )
          );
        }

        return next();
      } catch (error) {
        console.error(error);
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ message: error instanceof Error ? error.message : "Unexpected server error" }));
      }
    });
  },
});

export default defineConfig({
  plugins: [react(), devApiPlugin()],
  server: {
    port: 5173,
  },
});
