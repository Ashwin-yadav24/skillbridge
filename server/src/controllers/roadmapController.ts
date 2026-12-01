/**
 * SkillBridge AI — Career Roadmap Controller (Phase 8)
 */

import { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import mongoose from "mongoose";
import { z } from "zod/v4";
import { SkillGapAnalysis } from "../models/SkillGapAnalysis";
import { CareerRoadmap } from "../models/CareerRoadmap";
import { AppError } from "../middleware/errorHandler";
import { generateCareerRecommendationsForAnalysis } from "../services/aiRecommendationService";
import { generatePersonalizedRoadmap } from "../services/roadmapService";
import type { GapSkillItem } from "../services/recommendationScoringService";

const generateRoadmapSchema = z.object({
  analysisId: z.string().trim().min(1).optional(),
  careerGoal: z.string().trim().min(2).max(300).optional(),
});

const updateStageSchema = z.object({
  completionStatus: z.enum(["pending", "in_progress", "completed"]).optional(),
  taskIndex: z.number().int().min(0).optional(),
  taskCompleted: z.boolean().optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(["active", "completed", "archived"]),
});

function getAuthenticatedUserId(req: Request): string | null {
  if (process.env.NODE_ENV === "test") {
    const testId = (req as Request & { testUserId?: string }).testUserId;
    if (testId) return testId;
  }
  return getAuth(req)?.userId ?? null;
}

export async function generateRoadmap(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const parsed = generateRoadmapSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const { analysisId, careerGoal } = parsed.data;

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
            "No skill-gap analysis found. Run a skill-gap analysis before generating a roadmap.",
            400
          )
        );
      }
    }

    const occTitle = analysis.occupationSnapshot?.title ?? "Target Occupation";
    const sectorName = analysis.occupationSnapshot?.sectorName ?? "Unknown";
    const goalText = careerGoal || `Become job-ready as a ${occTitle}`;

    const compResults = analysis.competencyResults ?? [];
    const matchedSkills = compResults
      .filter((c: { matchStatus: string }) => c.matchStatus === "MATCHED")
      .map((c: { skillName: string }) => c.skillName);
    const partialSkills = compResults
      .filter((c: { matchStatus: string }) => c.matchStatus === "PARTIAL")
      .map((c: { skillName: string }) => c.skillName);
    const missingSkills = compResults
      .filter((c: { matchStatus: string }) => c.matchStatus === "MISSING")
      .map((c: { skillName: string }) => c.skillName);

    const gapInputs: GapSkillItem[] = compResults.map(
      (c: { skillName: string; importanceWeight: number; matchStatus: "MATCHED" | "PARTIAL" | "MISSING" }) => ({
        skillName: c.skillName,
        importanceWeight: c.importanceWeight,
        matchStatus: c.matchStatus,
      })
    );

    const recPayload = await generateCareerRecommendationsForAnalysis({
      occupationTitle: occTitle,
      sectorName,
      currentMatchScore: analysis.overallMatchScore ?? 0,
      competencyResults: gapInputs,
      limit: 5,
    });

    const roadmapData = await generatePersonalizedRoadmap({
      occupationTitle: occTitle,
      careerGoal: goalText,
      currentMatchScore: analysis.overallMatchScore ?? 0,
      matchedSkills,
      partialSkills,
      missingSkills,
      recommendedCourses: recPayload.recommendedCourses,
    });

    const saved = await CareerRoadmap.create({
      userId,
      analysisId: analysis._id,
      occupationId: analysis.occupationId,
      occupationTitle: occTitle,
      careerGoal: roadmapData.careerGoal,
      currentMatchScore: analysis.overallMatchScore ?? 0,
      stages: roadmapData.stages,
      estimatedDuration: roadmapData.estimatedDuration,
      completionCriteria: roadmapData.completionCriteria,
      status: "active",
      generatedBy: roadmapData.generatedBy,
    });

    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    next(err);
  }
}

export async function listRoadmaps(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const roadmaps = await CareerRoadmap.find({ userId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    res.json({ success: true, data: roadmaps });
  } catch (err) {
    next(err);
  }
}

export async function getRoadmapById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid roadmap ID.", 400));
    }

    const roadmap = await CareerRoadmap.findById(id).lean();
    if (!roadmap) return next(new AppError("Roadmap not found.", 404));
    if (roadmap.userId !== userId) return next(new AppError("Access denied.", 403));

    res.json({ success: true, data: roadmap });
  } catch (err) {
    next(err);
  }
}

export async function updateRoadmapStage(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const stageId = Array.isArray(req.params.stageId)
      ? req.params.stageId[0]
      : req.params.stageId;

    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(stageId)) {
      return next(new AppError("Invalid roadmap or stage ID.", 400));
    }

    const parsed = updateStageSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const roadmap = await CareerRoadmap.findById(id);
    if (!roadmap) return next(new AppError("Roadmap not found.", 404));
    if (roadmap.userId !== userId) return next(new AppError("Access denied.", 403));

    const stage = roadmap.stages.id(stageId);
    if (!stage) return next(new AppError("Roadmap stage not found.", 404));

    if (parsed.data.completionStatus !== undefined) {
      stage.completionStatus = parsed.data.completionStatus;
    }

    if (
      parsed.data.taskIndex !== undefined &&
      parsed.data.taskCompleted !== undefined &&
      stage.practicalTasks[parsed.data.taskIndex]
    ) {
      stage.practicalTasks[parsed.data.taskIndex].completed =
        parsed.data.taskCompleted;
    }

    // Auto-update overall roadmap status when all stages are completed
    const allDone = roadmap.stages.every(
      (s: { completionStatus: string }) => s.completionStatus === "completed"
    );
    if (allDone && roadmap.status === "active") {
      roadmap.status = "completed";
    } else if (!allDone && roadmap.status === "completed") {
      roadmap.status = "active";
    }

    await roadmap.save();
    res.json({ success: true, data: roadmap });
  } catch (err) {
    next(err);
  }
}

export async function updateRoadmapStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid roadmap ID.", 400));
    }

    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const roadmap = await CareerRoadmap.findById(id);
    if (!roadmap) return next(new AppError("Roadmap not found.", 404));
    if (roadmap.userId !== userId) return next(new AppError("Access denied.", 403));

    roadmap.status = parsed.data.status;
    await roadmap.save();
    res.json({ success: true, data: roadmap });
  } catch (err) {
    next(err);
  }
}

export async function deleteRoadmap(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid roadmap ID.", 400));
    }

    const roadmap = await CareerRoadmap.findById(id);
    if (!roadmap) return next(new AppError("Roadmap not found.", 404));
    if (roadmap.userId !== userId) return next(new AppError("Access denied.", 403));

    await roadmap.deleteOne();
    res.json({ success: true, message: "Roadmap deleted." });
  } catch (err) {
    next(err);
  }
}

