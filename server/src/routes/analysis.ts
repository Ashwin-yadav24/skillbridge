/**
 * SkillBridge AI — Skill Gap Analysis Routes
 *
 * All routes require Clerk authentication (`requireAuth`).
 *
 * POST   /api/analysis             — run skill-gap analysis & store snapshot
 * GET    /api/analysis             — list authenticated user's analyses
 * GET    /api/analysis/:id         — get single analysis
 * GET    /api/analysis/:id/report  — get structured analysis report
 * DELETE /api/analysis/:id         — delete an analysis owned by user
 */

import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middleware/clerkAuth";
import { arcjetProtect } from "../middleware/arcjet";
import {
  createAnalysis,
  listAnalyses,
  getAnalysisById,
  getAnalysisReport,
  deleteAnalysis,
} from "../controllers/analysisController";

const router = Router();

const analysisRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "development",
  message: {
    success: false,
    message: "Too many analysis requests. Please try again shortly.",
  },
});

router.use(requireAuth);

router.post("/", arcjetProtect("analysis"), analysisRateLimit, createAnalysis);
router.get("/", listAnalyses);
router.get("/:id/report", getAnalysisReport);
router.get("/:id", getAnalysisById);
router.delete("/:id", deleteAnalysis);

export default router;
