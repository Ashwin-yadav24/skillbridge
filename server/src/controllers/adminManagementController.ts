/**
 * SkillBridge AI — Admin Overview, Student Management & Skills Management Controller
 *
 * All endpoints require Clerk authentication + MongoDB-verified "admin" role.
 * Never exposes private resume files, certificates, or sensitive PII.
 */

import { Request, Response, NextFunction } from "express";
import { z } from "zod/v4";
import mongoose from "mongoose";
import { User } from "../models/User";
import { Occupation } from "../models/Occupation";
import { Skill } from "../models/Skill";
import { Course } from "../models/Course";
import { TrainingCentre } from "../models/TrainingCentre";
import { SkillGapAnalysis } from "../models/SkillGapAnalysis";
import { CareerRoadmap } from "../models/CareerRoadmap";
import { KnowledgeDocument } from "../models/KnowledgeDocument";
import { KnowledgeChunk } from "../models/KnowledgeChunk";
import { ImportHistory } from "../models/ImportHistory";
import { ProgressActivity } from "../models/ProgressActivity";
import { AppError } from "../middleware/errorHandler";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeSkillName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * GET /api/admin/overview
 * Real database aggregation counts and recent platform activity.
 */
export async function getAdminOverview(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const [
      totalStudents,
      suspendedStudents,
      totalOccupations,
      totalSkills,
      totalCourses,
      totalCentres,
      totalAnalyses,
      totalRoadmaps,
      totalKnowledgeDocs,
      totalKnowledgeChunks,
      recentImports,
      recentActivities,
    ] = await Promise.all([
      User.countDocuments({ role: "student" }),
      User.countDocuments({ role: "student", accountStatus: "suspended" }),
      Occupation.countDocuments({ isActive: true }),
      Skill.countDocuments({}),
      Course.countDocuments({ isActive: true }),
      TrainingCentre.countDocuments({ isActive: true }),
      SkillGapAnalysis.countDocuments({}),
      CareerRoadmap.countDocuments({}),
      KnowledgeDocument.countDocuments({}),
      KnowledgeChunk.countDocuments({}),
      ImportHistory.find({})
        .sort({ createdAt: -1 })
        .limit(5)
        .select("targetType fileName sourceName totalRecords insertedCount updatedCount failedCount dryRun createdAt")
        .lean(),
      ProgressActivity.find({})
        .sort({ createdAt: -1 })
        .limit(5)
        .select("activityType title description createdAt")
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        counts: {
          totalStudents,
          suspendedStudents,
          totalOccupations,
          totalSkills,
          totalCourses,
          totalCentres,
          totalAnalyses,
          totalRoadmaps,
          totalKnowledgeDocs,
          totalKnowledgeChunks,
        },
        recentImports,
        recentActivities,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/admin/students
 * Lists registered students with permitted metadata and activity summary counts.
 * Private resume files, certificates, and raw PII are never exposed.
 */
export async function adminListStudents(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit ?? "20"), 10) || 20));
    const search = String(req.query.search ?? "").trim();
    const status = String(req.query.status ?? "").trim();

    const filter: Record<string, unknown> = { role: "student" };
    if (status === "active" || status === "suspended") {
      filter.accountStatus = status;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ name: rx }, { email: rx }];
    }

    const [students, total] = await Promise.all([
      User.find(filter)
        .select("name email role accountStatus education createdAt updatedAt clerkId")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    const clerkIds = students.map((s) => s.clerkId);
    const [analysisCounts, roadmapCounts] = await Promise.all([
      SkillGapAnalysis.aggregate([
        { $match: { userId: { $in: clerkIds } } },
        { $group: { _id: "$userId", count: { $sum: 1 } } },
      ]),
      CareerRoadmap.aggregate([
        { $match: { userId: { $in: clerkIds } } },
        { $group: { _id: "$userId", count: { $sum: 1 } } },
      ]),
    ]);

    const analysisMap = new Map(analysisCounts.map((a) => [String(a._id), a.count as number]));
    const roadmapMap = new Map(roadmapCounts.map((r) => [String(r._id), r.count as number]));

    const data = students.map((s) => ({
      _id: s._id,
      name: s.name,
      email: s.email,
      accountStatus: s.accountStatus ?? "active",
      education: s.education,
      createdAt: s.createdAt,
      activitySummary: {
        analysesCount: analysisMap.get(s.clerkId) ?? 0,
        roadmapsCount: roadmapMap.get(s.clerkId) ?? 0,
      },
    }));

    res.status(200).json({
      success: true,
      data,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

const updateStudentStatusSchema = z.object({
  accountStatus: z.enum(["active", "suspended"]),
});

/**
 * PATCH /api/admin/students/:id/status
 * Suspend or reactivate a student account. Never modifies roles or admin accounts.
 */
export async function adminUpdateStudentStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id ?? "");
    if (!mongoose.isValidObjectId(id)) {
      return next(new AppError("Invalid student ID.", 400));
    }

    const parsed = updateStudentStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(
        new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400)
      );
    }

    const student = await User.findById(id).select("name email role accountStatus clerkId");
    if (!student) {
      return next(new AppError("Student not found.", 404));
    }
    if (student.role !== "student") {
      return next(new AppError("Cannot change status of an administrator account.", 403));
    }

    student.accountStatus = parsed.data.accountStatus;
    await student.save();

    res.status(200).json({
      success: true,
      data: {
        _id: student._id,
        name: student.name,
        email: student.email,
        accountStatus: student.accountStatus,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/admin/skills
 * List & search skills and identify potential duplicates.
 */
export async function adminListSkills(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? "30"), 10) || 30));
    const search = String(req.query.search ?? "").trim();

    const filter: Record<string, unknown> = {};
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ name: rx }, { category: rx }, { synonyms: rx }];
    }

    const [skills, total] = await Promise.all([
      Skill.find(filter)
        .sort({ name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Skill.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: skills,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

const skillMutationSchema = z.object({
  name: z.string().trim().min(1, "Skill name is required").max(120),
  category: z.string().trim().max(80).optional(),
  description: z.string().trim().max(500).optional(),
  synonyms: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  verificationStatus: z.enum(["demo", "imported", "verified", "pending"]).optional(),
  sourceName: z.string().trim().max(120).optional(),
});

/**
 * POST /api/admin/skills
 */
export async function adminCreateSkill(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = skillMutationSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const normalizedName = normalizeSkillName(parsed.data.name);
    const existing = await Skill.findOne({ normalizedName }).lean();
    if (existing) {
      return next(new AppError(`Skill "${parsed.data.name}" already exists.`, 409));
    }

    const skill = await Skill.create({
      name: parsed.data.name,
      normalizedName,
      category: parsed.data.category || "General",
      description: parsed.data.description,
      synonyms: parsed.data.synonyms ?? [],
      verificationStatus: parsed.data.verificationStatus ?? "pending",
      sourceInformation: { name: parsed.data.sourceName || "Admin Curated" },
    });

    res.status(201).json({ success: true, data: skill });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/admin/skills/:id
 */
export async function adminUpdateSkill(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id ?? "");
    if (!mongoose.isValidObjectId(id)) {
      return next(new AppError("Invalid skill ID.", 400));
    }

    const parsed = skillMutationSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const update: Record<string, unknown> = {};
    if (parsed.data.name) {
      update.name = parsed.data.name;
      update.normalizedName = normalizeSkillName(parsed.data.name);
    }
    if (parsed.data.category !== undefined) update.category = parsed.data.category;
    if (parsed.data.description !== undefined) update.description = parsed.data.description;
    if (parsed.data.synonyms !== undefined) update.synonyms = parsed.data.synonyms;
    if (parsed.data.verificationStatus !== undefined) {
      update.verificationStatus = parsed.data.verificationStatus;
    }

    const updated = await Skill.findByIdAndUpdate(id, { $set: update }, { new: true });
    if (!updated) {
      return next(new AppError("Skill not found.", 404));
    }

    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/admin/skills/:id
 */
export async function adminDeleteSkill(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id ?? "");
    if (!mongoose.isValidObjectId(id)) {
      return next(new AppError("Invalid skill ID.", 400));
    }

    const deleted = await Skill.findByIdAndDelete(id);
    if (!deleted) {
      return next(new AppError("Skill not found.", 404));
    }

    res.status(200).json({ success: true, message: "Skill deleted." });
  } catch (err) {
    next(err);
  }
}
