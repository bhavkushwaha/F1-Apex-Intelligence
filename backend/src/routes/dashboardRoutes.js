import { Router } from "express";
import { getDashboard, getDashboardContext } from "../controllers/dashboardController.js";

const router = Router();

router.get("/context", getDashboardContext);
router.get("/", getDashboard);

export default router;
