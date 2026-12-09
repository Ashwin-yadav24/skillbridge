import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middleware/clerkAuth";
import { arcjetProtect } from "../middleware/arcjet";
import {
  generateRoadmap,
  listRoadmaps,
  getRoadmapById,
  updateRoadmapStage,
  updateRoadmapStatus,
  deleteRoadmap,
} from "../controllers/roadmapController";

const router = Router();

const roadmapGenLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "development",
  message: { success: false, message: "Too many roadmap generation requests." },
});

router.use(requireAuth);

router.post("/generate", arcjetProtect("ai-generation"), roadmapGenLimiter, generateRoadmap);
router.get("/", listRoadmaps);
router.get("/:id", getRoadmapById);
router.patch("/:id/stages/:stageId", updateRoadmapStage);
router.patch("/:id/status", updateRoadmapStatus);
router.delete("/:id", deleteRoadmap);

export default router;

