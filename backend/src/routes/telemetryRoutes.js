import { Router } from "express";
import { getLiveTelemetry } from "../controllers/telemetryController.js";

const router = Router();

router.get("/", getLiveTelemetry);

export default router;
