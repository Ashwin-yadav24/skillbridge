/**
 * SkillBridge AI — Student Project Controller (Phase 10)
 */

import { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import mongoose from "mongoose";
import { z } from "zod/v4";
import { StudentProject } from "../models/StudentProject";
import { ProgressActivity } from "../models/ProgressActivity";
import { AppError } from "../middleware/errorHandler";

function getUserId(req: Request): string | null {
  if (process.env.NODE_ENV === "test") {
    const t = (req as Request & { testUserId?: string }).testUserId;
    if (t) return t;
  }
  return getAuth(req)?.userId ?? null;
}

const safeHttpUrl = z
  .string()
  .trim()
  .url()
  .refine((u) => /^https?:\/\//i.test(u), "URL must use http or https")
  .optional()
  .or(z.literal(""));

const projectSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional(),
  technologies: z.array(z.string().trim().max(80)).max(30).optional().default([]),
  relatedSkills: z.array(z.string().trim().max(120)).max(30).optional().default([]),
  githubUrl: safeHttpUrl,
  liveUrl: safeHttpUrl,
  status: z.enum(["planned", "in_progress", "completed"]).optional().default("in_progress"),
  startDate: z.string().optional(),
  completionDate: z.string().optional(),
  evidence: z.string().trim().max(1000).optional(),
});

export async function listProjects(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const projects = await StudentProject.find({ userId })
      .sort({ updatedAt: -1 })
      .lean();
    res.json({ success: true, data: projects });
  } catch (err) {
    next(err);
  }
}

export async function createProject(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const parsed = projectSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const d = parsed.data;
    const project = await StudentProject.create({
      userId,
      title: d.title,
      description: d.description,
      technologies: d.technologies,
      relatedSkills: d.relatedSkills,
      githubUrl: d.githubUrl || undefined,
      liveUrl: d.liveUrl || undefined,
      status: d.status,
      startDate: d.startDate ? new Date(d.startDate) : undefined,
      completionDate: d.completionDate ? new Date(d.completionDate) : undefined,
      evidence: d.evidence,
    });

    await ProgressActivity.create({
      userId,
      activityType: "project_update",
      title: `Added project: ${d.title}`,
      description: `Status: ${d.status}`,
      relatedResource: { kind: "StudentProject", id: project._id.toString() },
    });

    res.status(201).json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
}

export async function getProjectById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid project ID.", 400));
    }

    const project = await StudentProject.findById(id).lean();
    if (!project) return next(new AppError("Project not found.", 404));
    if (project.userId !== userId) return next(new AppError("Access denied.", 403));

    res.json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
}

export async function updateProject(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid project ID.", 400));
    }

    const parsed = projectSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const project = await StudentProject.findById(id);
    if (!project) return next(new AppError("Project not found.", 404));
    if (project.userId !== userId) return next(new AppError("Access denied.", 403));

    const d = parsed.data;
    if (d.title !== undefined) project.title = d.title;
    if (d.description !== undefined) project.description = d.description;
    if (d.technologies !== undefined) project.technologies = d.technologies;
    if (d.relatedSkills !== undefined) project.relatedSkills = d.relatedSkills;
    if (d.githubUrl !== undefined) project.githubUrl = d.githubUrl || undefined;
    if (d.liveUrl !== undefined) project.liveUrl = d.liveUrl || undefined;
    if (d.status !== undefined) project.status = d.status;
    if (d.evidence !== undefined) project.evidence = d.evidence;
    if (d.startDate !== undefined) {
      project.startDate = d.startDate ? new Date(d.startDate) : undefined;
    }
    if (d.completionDate !== undefined) {
      project.completionDate = d.completionDate ? new Date(d.completionDate) : undefined;
    }

    await project.save();

    await ProgressActivity.create({
      userId,
      activityType: "project_update",
      title: `Updated project: ${project.title}`,
      description: `Status: ${project.status}`,
      relatedResource: { kind: "StudentProject", id: project._id.toString() },
    });

    res.json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
}

export async function deleteProject(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    if (!userId) return next(new AppError("Authentication required.", 401));

    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid project ID.", 400));
    }

    const project = await StudentProject.findById(id);
    if (!project) return next(new AppError("Project not found.", 404));
    if (project.userId !== userId) return next(new AppError("Access denied.", 403));

    await project.deleteOne();
    res.json({ success: true, message: "Project deleted." });
  } catch (err) {
    next(err);
  }
}
