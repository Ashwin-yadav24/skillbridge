/**
 * SkillBridge AI — Course Recommendation Controller
 *
 * All routes require Clerk authentication (`requireAuth`).
 * Strictly verifies ownership of the SkillGapAnalysis before generating
 * or returning recommendations.
 */

import { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import mongoose from "mongoose";
import { z } from "zod/v4";
import { SkillGapAnalysis } from "../models/SkillGapAnalysis";
import { Course } from "../models/Course";
import { CourseSkill } from "../models/CourseSkill";
import { CourseRecommendation } from "../models/CourseRecommendation";
import { AppError } from "../middleware/errorHandler";
import {
  RECOMMENDATION_METHOD,
  recommendCoursesForGaps,
  type CourseCandidateInput,
  type GapCompetencyInput,
} from "../services/courseRecommendationEngine";

const createRecSchema = z.object({
  analysisId: z.string().trim().min(1, "Analysis ID is required"),
  limit: z.number().int().min(1).max(30).optional().default(10),
});

function getAuthenticatedUserId(req: Request): string | null {
  if (process.env.NODE_ENV === "test") {
    const testId = (req as Request & { testUserId?: string }).testUserId;
    if (testId) return testId;
  }
  return getAuth(req)?.userId ?? null;
}

export async function generateCourseRecommendations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      return next(new AppError("Authentication required.", 401));
    }

    const parsed = createRecSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => i.message).join("; ");
      return next(new AppError(msg, 400));
    }

    const { analysisId, limit } = parsed.data;
    if (!mongoose.Types.ObjectId.isValid(analysisId)) {
      return next(new AppError("Invalid analysis ID.", 400));
    }

    const analysis = await SkillGapAnalysis.findById(analysisId).lean();
    if (!analysis) {
      return next(new AppError("Skill-gap analysis not found.", 404));
    }
    if (analysis.userId !== userId) {
      return next(
        new AppError("Access denied. You do not own this analysis.", 403)
      );
    }

    const gapInputs: GapCompetencyInput[] = (analysis.competencyResults ?? []).map(
      (c: {
        skillId: mongoose.Types.ObjectId;
        skillName: string;
        importanceWeight: number;
        mandatory: boolean;
        matchStatus: "MATCHED" | "PARTIAL" | "MISSING";
      }) => ({
        skillId: c.skillId.toString(),
        skillName: c.skillName,
        importanceWeight: c.importanceWeight,
        mandatory: c.mandatory,
        matchStatus: c.matchStatus,
      })
    );

    const activeCourses = await Course.find({ isActive: true })
      .populate("sector", "name")
      .limit(200)
      .lean();

    const courseIds = activeCourses.map((c) => c._id);
    const courseSkillLinks = await CourseSkill.find({
      courseId: { $in: courseIds },
    })
      .populate("skillId", "name synonyms")
      .lean();

    const skillsByCourse = new Map<
      string,
      Array<{
        skillName: string;
        skillSynonyms?: string[];
        learningOutcome?: string;
        coverageLevel?: "introductory" | "intermediate" | "comprehensive";
      }>
    >();

    for (const link of courseSkillLinks) {
      const cId = link.courseId.toString();
      const skDoc = link.skillId as unknown as {
        name?: string;
        synonyms?: string[];
      } | null;
      if (!skDoc?.name) continue;

      const arr = skillsByCourse.get(cId) ?? [];
      arr.push({
        skillName: skDoc.name,
        skillSynonyms: skDoc.synonyms ?? [],
        learningOutcome: link.learningOutcome,
        coverageLevel: link.coverageLevel,
      });
      skillsByCourse.set(cId, arr);
    }

    const candidates: CourseCandidateInput[] = activeCourses.map((c) => {
      const sec = c.sector as unknown as { name?: string } | null;
      const pmkvyAssociated = (c.schemeAssociations ?? []).some(
        (s: { schemeName: string; verified?: boolean }) =>
          s.schemeName.toLowerCase().includes("pmkvy") && Boolean(s.verified)
      );

      return {
        courseId: c._id.toString(),
        courseName: c.courseName,
        slug: c.slug,
        sectorName: sec?.name ?? "Unknown",
        nsqfLevel: c.nsqfLevel,
        duration: c.duration,
        durationUnit: c.durationUnit,
        verificationStatus: c.verificationStatus,
        pmkvyAssociated,
        skills: skillsByCourse.get(c._id.toString()) ?? [],
        skillsCoveredFallback: c.skillsCovered ?? [],
      };
    });

    const ranked = recommendCoursesForGaps(gapInputs, candidates).slice(0, limit);

    const missingSkills = gapInputs
      .filter((g) => g.matchStatus === "MISSING")
      .map((g) => g.skillName);
    const partialSkills = gapInputs
      .filter((g) => g.matchStatus === "PARTIAL")
      .map((g) => g.skillName);

    const saved = await CourseRecommendation.create({
      userId,
      analysisId: analysis._id,
      occupationId: analysis.occupationId,
      occupationTitle: analysis.occupationSnapshot?.title ?? "Unknown",
      missingSkills,
      partialSkills,
      recommendedCourses: ranked.map((r) => ({
        ...r,
        courseId: new mongoose.Types.ObjectId(r.courseId),
      })),
      recommendationMethod: RECOMMENDATION_METHOD,
      generatedAt: new Date(),
    });

    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    next(err);
  }
}

export async function listCourseRecommendations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      return next(new AppError("Authentication required.", 401));
    }

    const list = await CourseRecommendation.find({ userId })
      .sort({ generatedAt: -1 })
      .limit(30)
      .lean();

    res.json({ success: true, data: list });
  } catch (err) {
    next(err);
  }
}

export async function getCourseRecommendationById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      return next(new AppError("Authentication required.", 401));
    }

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid recommendation ID.", 400));
    }

    const rec = await CourseRecommendation.findById(id).lean();
    if (!rec) {
      return next(new AppError("Recommendation not found.", 404));
    }
    if (rec.userId !== userId) {
      return next(new AppError("Access denied.", 403));
    }

    res.json({ success: true, data: rec });
  } catch (err) {
    next(err);
  }
}
