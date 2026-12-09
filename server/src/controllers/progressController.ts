/**
 * SkillBridge AI — Progress Controller (Phase 10)
 */

import { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import mongoose from "mongoose";
import { z } from "zod/v4";
import { StudentSkillProgress } from "../models/StudentSkillProgress";
import { CourseProgress } from "../models/CourseProgress";
import { Course } from "../models/Course";
import { CareerRoadmap } from "../models/CareerRoadmap";
import { SkillGapAnalysis } from "../models/SkillGapAnalysis";
import { ProgressActivity } from "../models/ProgressActivity";
import { AppError } from "../middleware/errorHandler";
import {
  compareAnalyses,
  getProgressOverview,
  reassessOccupationSkillGap,
} from "../services/progressService";
import { normalizeSkillName } from "../services/skillNormalizer";

function getUserId(req: Request): string | null {
  if (process.env.NODE_ENV === "test") {
    const t = (req as Request & { testUserId?: string }).testUserId;
    if (t) return t;
  }
  return getAuth(req)?.userId ?? null;
}

const createSkillProgressSchema = z.object({
  skillName: z.string().trim().min(1).max(200),
  skillId: z.string().optional(),
  occupationId: z.string().optional(),
  proficiencyLevel: z
    .enum(["Beginner", "Intermediate", "Advanced"])
    .optional()
    .default("Beginner"),
  learningStatus: z
    .enum(["Not Started", "Learning", "Practiced", "Completed"])
    .optional()
    .default("Learning"),
  evidenceReferences: z.array(z.string().trim().max(300)).max(20).optional().default([]),
});

const updateSkillProgressSchema = z.object({
  proficiencyLevel: z.enum(["Beginner", "Intermediate", "Advanced"]).optional(),
  learningStatus: z
    .enum(["Not Started", "Learning", "Practiced", "Completed"])
    .optional(),
  evidenceReferences: z.array(z.string().trim().max(300)).max(20).optional(),
});

const createCourseProgressSchema = z.object({
  courseId: z.string().trim().min(1),
  status: z.enum(["saved", "in_progress", "completed"]).optional().default("saved"),
  progressPercentage: z.number().min(0).max(100).optional().default(0),
  completionEvidence: z
    .object({
      note: z.string().trim().max(500).optional(),
      certificateUrl: z.string().url().optional().or(z.literal("")),
    })
    .optional(),
});

const updateCourseProgressSchema = z.object({
  status: z.enum(["saved", "in_progress", "completed"]).optional(),
  progressPercentage: z.number().min(0).max(100).optional(),
  completionEvidence: z
    .object({
      note: z.string().trim().max(500).optional(),
      certificateUrl: z.string().url().optional().or(z.literal("")),
    })
    .optional(),
});

const reassessSchema = z.object({
  occupationId: z.string().trim().min(1),
  resumeId: z.string().trim().optional(),
});

// ─── Skill Progress ──────────────────────────────────────────────────────────

export async function listSkillProgress(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const items = await StudentSkillProgress.find({ userId })
      .populate("occupationId", "title slug")
      .sort({ updatedAt: -1 })
      .lean();

    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

export async function createSkillProgress(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const parsed = createSkillProgressSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const d = parsed.data;
    const normalizedSkillName = normalizeSkillName(d.skillName);
    const occId =
      d.occupationId && mongoose.Types.ObjectId.isValid(d.occupationId)
        ? new mongoose.Types.ObjectId(d.occupationId)
        : null;

    const existing = await StudentSkillProgress.findOne({
      userId,
      normalizedSkillName,
      occupationId: occId,
    }).lean();

    if (existing) {
      return next(
        new AppError("Skill progress entry already exists for this skill and occupation.", 409)
      );
    }

    const created = await StudentSkillProgress.create({
      userId,
      skillId:
        d.skillId && mongoose.Types.ObjectId.isValid(d.skillId)
          ? d.skillId
          : undefined,
      skillName: d.skillName,
      normalizedSkillName,
      occupationId: occId,
      proficiencyLevel: d.proficiencyLevel,
      learningStatus: d.learningStatus,
      evidenceReferences: d.evidenceReferences,
      verificationStatus: "student_reported",
    });

    await ProgressActivity.create({
      userId,
      activityType: "skill_update",
      title: `Started tracking skill: ${d.skillName}`,
      description: `Level: ${d.proficiencyLevel}, Status: ${d.learningStatus}`,
      relatedResource: { kind: "StudentSkillProgress", id: created._id.toString() },
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

export async function updateSkillProgress(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid skill progress ID.", 400));
    }

    const parsed = updateSkillProgressSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const doc = await StudentSkillProgress.findById(id);
    if (!doc) return next(new AppError("Skill progress record not found.", 404));
    if (doc.userId !== userId) return next(new AppError("Access denied.", 403));

    if (
      parsed.data.proficiencyLevel &&
      parsed.data.proficiencyLevel !== doc.proficiencyLevel
    ) {
      doc.previousProficiencyLevel = doc.proficiencyLevel;
      doc.proficiencyLevel = parsed.data.proficiencyLevel;
    }
    if (parsed.data.learningStatus !== undefined) {
      doc.learningStatus = parsed.data.learningStatus;
    }
    if (parsed.data.evidenceReferences !== undefined) {
      doc.evidenceReferences = parsed.data.evidenceReferences;
    }

    await doc.save();

    await ProgressActivity.create({
      userId,
      activityType: "skill_update",
      title: `Updated skill: ${doc.skillName}`,
      description: `Level: ${doc.proficiencyLevel}, Status: ${doc.learningStatus}`,
      relatedResource: { kind: "StudentSkillProgress", id: doc._id.toString() },
    });

    res.json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
}

export async function deleteSkillProgress(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid skill progress ID.", 400));
    }

    const doc = await StudentSkillProgress.findById(id);
    if (!doc) return next(new AppError("Skill progress record not found.", 404));
    if (doc.userId !== userId) return next(new AppError("Access denied.", 403));

    await doc.deleteOne();
    res.json({ success: true, message: "Skill progress deleted." });
  } catch (err) {
    next(err);
  }
}

// ─── Course Progress ─────────────────────────────────────────────────────────

export async function listCourseProgress(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const items = await CourseProgress.find({ userId })
      .populate("courseId", "courseName slug skillsCovered duration durationUnit verificationStatus")
      .sort({ updatedAt: -1 })
      .lean();

    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

export async function createCourseProgress(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const parsed = createCourseProgressSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const d = parsed.data;
    if (!mongoose.Types.ObjectId.isValid(d.courseId)) {
      return next(new AppError("Invalid course ID.", 400));
    }

    const course = await Course.findOne({ _id: d.courseId, isActive: true })
      .select("courseName")
      .lean();
    if (!course) return next(new AppError("Course not found.", 404));

    const existing = await CourseProgress.findOne({ userId, courseId: d.courseId }).lean();
    if (existing) {
      return next(new AppError("Course is already in your progress tracker.", 409));
    }

    const pct = d.status === "completed" ? 100 : d.progressPercentage;
    const created = await CourseProgress.create({
      userId,
      courseId: d.courseId,
      status: d.status,
      progressPercentage: pct,
      startedAt: d.status !== "saved" ? new Date() : undefined,
      completedAt: d.status === "completed" ? new Date() : undefined,
      completionEvidence: d.completionEvidence,
      verificationStatus: "student_reported",
    });

    await ProgressActivity.create({
      userId,
      activityType: "course_progress",
      title: `Tracked course: ${course.courseName}`,
      description: `Status: ${d.status} (${pct}%)`,
      relatedResource: { kind: "CourseProgress", id: created._id.toString() },
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

export async function updateCourseProgress(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid course progress ID.", 400));
    }

    const parsed = updateCourseProgressSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const doc = await CourseProgress.findById(id).populate("courseId", "courseName");
    if (!doc) return next(new AppError("Course progress not found.", 404));
    if (doc.userId !== userId) return next(new AppError("Access denied.", 403));

    if (parsed.data.status !== undefined) {
      doc.status = parsed.data.status;
      if (parsed.data.status === "in_progress" && !doc.startedAt) {
        doc.startedAt = new Date();
      }
      if (parsed.data.status === "completed") {
        doc.progressPercentage = 100;
        doc.completedAt = doc.completedAt ?? new Date();
      }
    }
    if (parsed.data.progressPercentage !== undefined) {
      doc.progressPercentage = parsed.data.progressPercentage;
      if (doc.progressPercentage === 100) {
        doc.status = "completed";
        doc.completedAt = doc.completedAt ?? new Date();
      } else if (doc.progressPercentage > 0 && doc.status === "saved") {
        doc.status = "in_progress";
        doc.startedAt = doc.startedAt ?? new Date();
      }
    }
    if (parsed.data.completionEvidence !== undefined) {
      doc.completionEvidence = parsed.data.completionEvidence;
    }

    await doc.save();

    const cName =
      (doc.courseId as unknown as { courseName?: string })?.courseName ?? "Course";
    await ProgressActivity.create({
      userId,
      activityType: "course_progress",
      title: `Updated course progress: ${cName}`,
      description: `Status: ${doc.status} (${doc.progressPercentage}%)`,
      relatedResource: { kind: "CourseProgress", id: doc._id.toString() },
    });

    res.json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
}

// ─── Roadmap Progress ────────────────────────────────────────────────────────

export async function getRoadmapProgressSummary(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const roadmaps = await CareerRoadmap.find({ userId }).sort({ updatedAt: -1 }).lean();
    const mapped = roadmaps.map((r) => {
      const totalStages = r.stages?.length ?? 0;
      const completedStages = (r.stages ?? []).filter(
        (s: { completionStatus: string }) => s.completionStatus === "completed"
      ).length;
      const pct = totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0;
      const nextStage = (r.stages ?? []).find(
        (s: { completionStatus: string }) => s.completionStatus !== "completed"
      );
      return {
        ...r,
        completionPercentage: pct,
        completedStages,
        totalStages,
        nextStageTitle: nextStage?.title ?? null,
      };
    });

    res.json({ success: true, data: mapped });
  } catch (err) {
    next(err);
  }
}

export async function patchRoadmapProgress(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid roadmap ID.", 400));
    }

    const schema = z.object({
      stageId: z.string().min(1),
      completionStatus: z.enum(["pending", "in_progress", "completed"]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const roadmap = await CareerRoadmap.findById(id);
    if (!roadmap) return next(new AppError("Roadmap not found.", 404));
    if (roadmap.userId !== userId) return next(new AppError("Access denied.", 403));

    const stage = roadmap.stages.id(parsed.data.stageId);
    if (!stage) return next(new AppError("Stage not found.", 404));

    stage.completionStatus = parsed.data.completionStatus;
    const allDone = roadmap.stages.every(
      (s: { completionStatus: string }) => s.completionStatus === "completed"
    );
    roadmap.status = allDone ? "completed" : "active";
    await roadmap.save();

    await ProgressActivity.create({
      userId,
      activityType: "roadmap_stage",
      title: `Roadmap stage "${stage.title}" marked ${stage.completionStatus}`,
      relatedResource: { kind: "CareerRoadmap", id: roadmap._id.toString() },
    });

    res.json({ success: true, data: roadmap });
  } catch (err) {
    next(err);
  }
}

// ─── Skill-Gap Reassessment & Comparison ─────────────────────────────────────

export async function postReassessSkillGap(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const parsed = reassessSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    if (!mongoose.Types.ObjectId.isValid(parsed.data.occupationId)) {
      return next(new AppError("Invalid occupation ID.", 400));
    }

    const result = await reassessOccupationSkillGap({
      userId,
      occupationId: parsed.data.occupationId,
      resumeId: parsed.data.resumeId,
    });

    res.status(201).json({ success: true, data: result });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "OCCUPATION_NOT_FOUND") {
        return next(new AppError("Occupation not found or inactive.", 404));
      }
      if (err.message === "COMPLETED_RESUME_REQUIRED") {
        return next(
          new AppError("A completed parsed resume is required before reassessment.", 400)
        );
      }
    }
    next(err);
  }
}

export async function getSkillGapComparison(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const occupationId = Array.isArray(req.params.occupationId)
      ? req.params.occupationId[0]
      : req.params.occupationId;
    if (!mongoose.Types.ObjectId.isValid(occupationId)) {
      return next(new AppError("Invalid occupation ID.", 400));
    }

    const analyses = await SkillGapAnalysis.find({ userId, occupationId })
      .sort({ analyzedAt: -1 })
      .limit(20)
      .lean();

    const comparison = compareAnalyses(analyses);
    res.json({ success: true, data: comparison });
  } catch (err) {
    next(err);
  }
}

// ─── Overview & Activity ─────────────────────────────────────────────────────

export async function getOverview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const overview = await getProgressOverview(userId);
    res.json({ success: true, data: overview });
  } catch (err) {
    next(err);
  }
}

export async function getActivityTimeline(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const activities = await ProgressActivity.find({ userId })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    res.json({ success: true, data: activities });
  } catch (err) {
    next(err);
  }
}
