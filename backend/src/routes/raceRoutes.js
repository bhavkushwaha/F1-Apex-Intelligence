import { Router } from "express";
import { getRaceExplorer, getSessionReplay, listMeetings } from "../controllers/raceController.js";

const router = Router();

router.get("/", listMeetings);
router.get("/session/:id", getSessionReplay);
router.get("/:id", getRaceExplorer);

export default router;
