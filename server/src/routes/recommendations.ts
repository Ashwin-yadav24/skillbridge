import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middleware/clerkAuth";
import {
  generateCourseRecommendations,
  listCourseRecommendations,
  getCourseRecommendationById,
} from "../controllers/recommendationController";

const router = Router();

const recLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "development",
  message: { success: false, message: "Too many recommendation requests." },
});

router.use(requireAuth);

router.post("/courses", recLimiter, generateCourseRecommendations);
router.get("/courses", listCourseRecommendations);
router.get("/courses/:id", getCourseRecommendationById);

export default router;
