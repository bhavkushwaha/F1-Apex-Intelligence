import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import driverRoutes from "./routes/driverRoutes.js";
import raceRoutes from "./routes/raceRoutes.js";
import telemetryRoutes from "./routes/telemetryRoutes.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 4000);

app.set("etag", false);

app.use(cors());
app.use(express.json());
app.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

app.get("/api/health", async (_req, res) => {
  res.json({
    ok: true,
    cache: "memory",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/dashboard", dashboardRoutes);
app.use("/api/driver", driverRoutes);
app.use("/api/race", raceRoutes);
app.use("/api/telemetry", telemetryRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({
    message: err.message || "Unexpected server error",
  });
});

app.listen(port, () => {
  console.log(`F1 Intelligence backend listening on http://localhost:${port}`);
});
