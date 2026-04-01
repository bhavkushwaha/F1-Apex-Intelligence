import { Router } from "express";
import { getDriverAnalytics } from "../controllers/driverController.js";

const router = Router();

router.get("/:id", getDriverAnalytics);

export default router;
