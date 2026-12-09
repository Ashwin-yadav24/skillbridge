import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middleware/clerkAuth";
import {
  listSkillProgress,
  createSkillProgress,
  updateSkillProgress,
  deleteSkillProgress,
  listCourseProgress,
  createCourseProgress,
  updateCourseProgress,
  getRoadmapProgressSummary,
  patchRoadmapProgress,
  postReassessSkillGap,
  getSkillGapComparison,
  getOverview,
  getActivityTimeline,
} from "../controllers/progressController";

const router = Router();

const reassessLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "development",
  message: { success: false, message: "Too many reassessment requests." },
});

router.use(requireAuth);

router.get("/overview", getOverview);
router.get("/activity", getActivityTimeline);

router.get("/skills", listSkillProgress);
router.post("/skills", createSkillProgress);
router.patch("/skills/:id", updateSkillProgress);
router.delete("/skills/:id", deleteSkillProgress);

router.get("/courses", listCourseProgress);
router.post("/courses", createCourseProgress);
router.patch("/courses/:id", updateCourseProgress);

router.get("/roadmap", getRoadmapProgressSummary);
router.patch("/roadmap/:id", patchRoadmapProgress);

router.post("/reassess", reassessLimiter, postReassessSkillGap);
router.get("/comparison/:occupationId", getSkillGapComparison);

export default router;
