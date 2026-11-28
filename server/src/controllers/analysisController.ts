/**
 * SkillBridge AI — Skill Gap Analysis Controller
 *
 * All endpoints require Clerk authentication (`requireAuth`).
 * All queries are scoped to `getAuth(req).userId` — users can only
 * analyze their own resumes and view/delete their own analyses.
 * Match scores are always computed deterministically on the backend.
 */

import { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import mongoose from "mongoose";
import { z } from "zod/v4";
import { Resume } from "../models/Resume";
import { Occupation } from "../models/Occupation";
import { OccupationSkill } from "../models/OccupationSkill";
import { SkillGapAnalysis } from "../models/SkillGapAnalysis";
import { AppError } from "../middleware/errorHandler";
import {
  evaluateSkillGap,
  type OccupationCompetencyInput,
  type ResumeSkillInput,
} from "../services/skillMatchingEngine";

// ─── Request validation schemas ──────────────────────────────────────────────

const confirmedSkillSchema = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().max(100).optional().default("General"),
  evidence: z.string().trim().max(500).optional().default(""),
});

const createAnalysisSchema = z.object({
  resumeId: z.string().trim().min(1, "Resume ID is required"),
  occupationId: z.string().trim().min(1, "Occupation ID is required"),
  confirmedSkills: z.array(confirmedSkillSchema).max(200).optional(),
});

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

function getAuthenticatedUserId(req: Request): string | null {
  if (process.env.NODE_ENV === "test") {
    const testId = (req as Request & { testUserId?: string }).testUserId;
    if (testId) return testId;
  }
  return getAuth(req)?.userId ?? null;
}

// ─── POST /api/analysis ──────────────────────────────────────────────────────

export async function createAnalysis(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      return next(new AppError("Authentication required.", 401));
    }

    const parsed = createAnalysisSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => i.message).join("; ");
      return next(new AppError(msg, 400));
    }

    const { resumeId, occupationId, confirmedSkills } = parsed.data;

    if (!isValidObjectId(resumeId)) {
      return next(new AppError("Invalid resume ID.", 400));
    }
    if (!isValidObjectId(occupationId)) {
      return next(new AppError("Invalid occupation ID.", 400));
    }

    // 1. Verify resume existence & ownership
    const resume = await Resume.findById(resumeId).lean();
    if (!resume) {
      return next(new AppError("Resume not found.", 404));
    }
    if (resume.userId !== userId) {
      return next(
        new AppError("Access denied. You do not own this resume.", 403)
      );
    }
    if (resume.status !== "completed" || !resume.extractedData) {
      return next(
        new AppError(
          "Resume extraction is not completed yet. Please wait for processing to finish.",
          400
        )
      );
    }

    // 2. Fetch active occupation & sector
    const occupation = await Occupation.findOne({
      _id: occupationId,
      isActive: true,
    })
      .populate("sector", "name slug")
      .lean();

    if (!occupation) {
      return next(new AppError("Occupation not found or inactive.", 404));
    }

    // 3. Fetch occupation required competencies
    const occSkills = await OccupationSkill.find({
      occupationId: occupation._id,
    })
      .populate({
        path: "skillId",
        select: "name category synonyms relatedSkills",
        populate: {
          path: "relatedSkills",
          select: "name",
        },
      })
      .sort({ mandatory: -1, importanceWeight: -1 })
      .lean();

    const competencies: OccupationCompetencyInput[] = [];
    for (const os of occSkills) {
      const skillDoc = os.skillId as unknown as {
        _id?: mongoose.Types.ObjectId;
        name?: string;
        category?: string;
        synonyms?: string[];
        relatedSkills?: Array<{ name?: string }>;
      } | null;

      if (!skillDoc?._id || !skillDoc.name) continue;

      competencies.push({
        skillId: skillDoc._id.toString(),
        skillName: skillDoc.name,
        skillCategory: skillDoc.category ?? "General",
        skillSynonyms: skillDoc.synonyms ?? [],
        relatedSkillNames: (skillDoc.relatedSkills ?? [])
          .map((r) => r.name ?? "")
          .filter(Boolean),
        competencyDescription: os.competencyDescription ?? "",
        importanceWeight: os.importanceWeight,
        mandatory: os.mandatory,
        proficiencyExpectation: os.proficiencyExpectation,
      });
    }

    // 4. Determine confirmed resume skills (explicitly confirmed or extracted)
    const skillsToAnalyze: ResumeSkillInput[] =
      confirmedSkills !== undefined
        ? confirmedSkills
        : (resume.extractedData.skills ?? []).map((s: { name: string; category?: string; evidence?: string }) => ({
            name: s.name,
            category: s.category ?? "General",
            evidence: s.evidence ?? "",
          }));

    // 5. Run deterministic matching engine (no Gemini calls)
    const evaluation = evaluateSkillGap(skillsToAnalyze, competencies);

    const sectorObj = occupation.sector as unknown as { name?: string } | null;
    const sectorName = sectorObj?.name ?? "Unknown";

    // 6. Persist analysis snapshot
    const analysis = await SkillGapAnalysis.create({
      userId,
      resumeId: resume._id,
      occupationId: occupation._id,
      analysisStatus: "completed",
      overallMatchScore: evaluation.overallMatchScore,
      totalCompetencies: evaluation.totalCompetencies,
      matchedCount: evaluation.matchedCount,
      partialCount: evaluation.partialCount,
      missingCount: evaluation.missingCount,
      totalWeight: evaluation.totalWeight,
      weightedScoreSum: evaluation.weightedScoreSum,
      competencyResults: evaluation.competencyResults.map((c) => ({
        ...c,
        skillId: new mongoose.Types.ObjectId(c.skillId),
      })),
      confirmedSkillsSnapshot: skillsToAnalyze.map((s) => ({
        name: s.name,
        category: s.category ?? "General",
        evidence: s.evidence ?? "",
      })),
      occupationSnapshot: {
        title: occupation.title,
        slug: occupation.slug,
        sectorName,
        qpCode: occupation.qpCode,
        qualificationCode: occupation.qualificationCode,
        qualificationTitle: occupation.qualificationTitle,
        nsqfLevel: occupation.nsqfLevel,
        verificationStatus: occupation.verificationStatus,
        sourceName: occupation.sourceInformation?.name,
      },
      resumeSnapshot: {
        originalFileName: resume.originalFileName,
        fileType: resume.fileType,
      },
      scoringMethod: evaluation.scoringMethod,
      scoringExplanation: evaluation.scoringExplanation,
      analyzedAt: new Date(),
    });

    res.status(201).json({ success: true, data: analysis });
  } catch (err) {
    next(err);
  }
}

// ─── GET /api/analysis ───────────────────────────────────────────────────────

export async function listAnalyses(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      return next(new AppError("Authentication required.", 401));
    }

    const page = Math.max(1, parseInt((req.query.page as string) ?? "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) ?? "20", 10) || 20));

    const total = await SkillGapAnalysis.countDocuments({ userId });
    const analyses = await SkillGapAnalysis.find({ userId })
      .select("-competencyResults -confirmedSkillsSnapshot")
      .sort({ analyzedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      success: true,
      data: analyses,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
}

// ─── GET /api/analysis/:id ───────────────────────────────────────────────────

export async function getAnalysisById(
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
    if (!isValidObjectId(id)) {
      return next(new AppError("Invalid analysis ID.", 400));
    }

    const analysis = await SkillGapAnalysis.findById(id).lean();
    if (!analysis) {
      return next(new AppError("Analysis not found.", 404));
    }
    if (analysis.userId !== userId) {
      return next(new AppError("Access denied.", 403));
    }

    res.json({ success: true, data: analysis });
  } catch (err) {
    next(err);
  }
}

// ─── GET /api/analysis/:id/report ────────────────────────────────────────────

export async function getAnalysisReport(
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
    if (!isValidObjectId(id)) {
      return next(new AppError("Invalid analysis ID.", 400));
    }

    const analysis = await SkillGapAnalysis.findById(id).lean();
    if (!analysis) {
      return next(new AppError("Analysis not found.", 404));
    }
    if (analysis.userId !== userId) {
      return next(new AppError("Access denied.", 403));
    }

    const matched = analysis.competencyResults.filter(
      (c: { matchStatus: string }) => c.matchStatus === "MATCHED"
    );
    const partial = analysis.competencyResults.filter(
      (c: { matchStatus: string }) => c.matchStatus === "PARTIAL"
    );
    const missing = analysis.competencyResults.filter(
      (c: { matchStatus: string }) => c.matchStatus === "MISSING"
    );

    res.json({
      success: true,
      data: {
        ...analysis,
        groupedCompetencies: {
          matched,
          partial,
          missing,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

// ─── DELETE /api/analysis/:id ────────────────────────────────────────────────

export async function deleteAnalysis(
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
    if (!isValidObjectId(id)) {
      return next(new AppError("Invalid analysis ID.", 400));
    }

    const analysis = await SkillGapAnalysis.findById(id);
    if (!analysis) {
      return next(new AppError("Analysis not found.", 404));
    }
    if (analysis.userId !== userId) {
      return next(new AppError("Access denied.", 403));
    }

    await analysis.deleteOne();
    res.json({ success: true, message: "Analysis deleted." });
  } catch (err) {
    next(err);
  }
}
