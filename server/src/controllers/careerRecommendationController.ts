/**
 * SkillBridge AI — Career Recommendation Controller (Phase 8)
 */

import { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import mongoose from "mongoose";
import { z } from "zod/v4";
import { SkillGapAnalysis } from "../models/SkillGapAnalysis";
import { CareerRecommendation } from "../models/CareerRecommendation";
import { User } from "../models/User";
import { AppError } from "../middleware/errorHandler";
import { generateCareerRecommendationsForAnalysis } from "../services/aiRecommendationService";
import type { GapSkillItem } from "../services/recommendationScoringService";

const createCareerRecSchema = z.object({
  analysisId: z.string().trim().min(1).optional(),
  limit: z.number().int().min(1).max(20).optional().default(6),
});

function getAuthenticatedUserId(req: Request): string | null {
  if (process.env.NODE_ENV === "test") {
    const testId = (req as Request & { testUserId?: string }).testUserId;
    if (testId) return testId;
  }
  return getAuth(req)?.userId ?? null;
}

export async function createCareerRecommendation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const parsed = createCareerRecSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const { analysisId, limit } = parsed.data;

    // Retrieve specified analysis or user's latest analysis
    let analysis;
    if (analysisId) {
      if (!mongoose.Types.ObjectId.isValid(analysisId)) {
        return next(new AppError("Invalid analysis ID.", 400));
      }
      analysis = await SkillGapAnalysis.findById(analysisId).lean();
      if (!analysis) return next(new AppError("Skill-gap analysis not found.", 404));
      if (analysis.userId !== userId) {
        return next(new AppError("Access denied. You do not own this analysis.", 403));
      }
    } else {
      analysis = await SkillGapAnalysis.findOne({ userId })
        .sort({ analyzedAt: -1 })
        .lean();
      if (!analysis) {
        return next(
          new AppError(
            "No skill-gap analysis found. Please run a skill-gap analysis first.",
            400
          )
        );
      }
    }

    const userDoc = await User.findOne({ clerkId: userId }).select("education").lean();
    const eduSummary = userDoc?.education?.qualification ?? "";

    const gaps: GapSkillItem[] = (analysis.competencyResults ?? []).map(
      (c: { skillName: string; importanceWeight: number; matchStatus: "MATCHED" | "PARTIAL" | "MISSING" }) => ({
        skillName: c.skillName,
        importanceWeight: c.importanceWeight,
        matchStatus: c.matchStatus,
      })
    );

    const payload = await generateCareerRecommendationsForAnalysis({
      occupationTitle: analysis.occupationSnapshot?.title ?? "Target Occupation",
      sectorName: analysis.occupationSnapshot?.sectorName ?? "Unknown",
      currentMatchScore: analysis.overallMatchScore ?? 0,
      competencyResults: gaps,
      educationSummary: eduSummary,
      limit,
    });

    const saved = await CareerRecommendation.create({
      userId,
      analysisId: analysis._id,
      occupationId: analysis.occupationId,
      occupationTitle: analysis.occupationSnapshot?.title ?? "Target Occupation",
      recommendedCourses: payload.recommendedCourses.map((c) => ({
        ...c,
        courseId: new mongoose.Types.ObjectId(c.courseId),
        centreReferences: c.centreReferences.map((cr) => ({
          ...cr,
          centreId: new mongoose.Types.ObjectId(cr.centreId),
        })),
      })),
      recommendedSkills: payload.recommendedSkills,
      recommendationReasons: payload.recommendationReasons,
      aiGuidanceSummary: payload.aiGuidanceSummary,
      aiExplanationStatus: payload.aiExplanationStatus,
      recommendationScore: payload.recommendationScore,
      scoringMethod: payload.scoringMethod,
      generatedAt: new Date(),
    });

    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    next(err);
  }
}

export async function listCareerRecommendations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const list = await CareerRecommendation.find({ userId })
      .sort({ generatedAt: -1 })
      .limit(20)
      .lean();

    res.json({ success: true, data: list });
  } catch (err) {
    next(err);
  }
}

export async function getCareerRecommendationById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid recommendation ID.", 400));
    }

    const rec = await CareerRecommendation.findById(id).lean();
    if (!rec) return next(new AppError("Recommendation not found.", 404));
    if (rec.userId !== userId) return next(new AppError("Access denied.", 403));

    res.json({ success: true, data: rec });
  } catch (err) {
    next(err);
  }
}

