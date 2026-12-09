import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middleware/clerkAuth";
import { arcjetProtect } from "../middleware/arcjet";
import {
  generateCourseRecommendations,
  listCourseRecommendations,
  getCourseRecommendationById,
} from "../controllers/recommendationController";
import {
  createCareerRecommendation,
  listCareerRecommendations,
  getCareerRecommendationById,
} from "../controllers/careerRecommendationController";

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

router.post("/courses", arcjetProtect("analysis"), recLimiter, generateCourseRecommendations);
router.get("/courses", listCourseRecommendations);
router.get("/courses/:id", getCourseRecommendationById);

router.post("/career", arcjetProtect("ai-generation"), recLimiter, createCareerRecommendation);
router.get("/career", listCareerRecommendations);
router.get("/career/:id", getCareerRecommendationById);

export default router;
