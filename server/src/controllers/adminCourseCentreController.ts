/**
 * SkillBridge AI — Admin Course & Training Centre Controller
 *
 * Protected by requireAuth + requireRole("admin").
 */

import { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import mongoose from "mongoose";
import { z } from "zod/v4";
import { Course } from "../models/Course";
import { TrainingCentre } from "../models/TrainingCentre";
import { CourseSkill } from "../models/CourseSkill";
import { Sector } from "../models/Sector";
import { Skill } from "../models/Skill";
import { ImportHistory } from "../models/ImportHistory";
import {
  importCoursesFromFile,
  importCentresFromFile,
} from "../services/courseImportService";
import { isApprovedOfficialPortalUrl } from "../config/officialPortals";
import { AppError } from "../middleware/errorHandler";

function slugify(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

const courseSchema = z.object({
  courseName: z.string().trim().min(2).max(240),
  description: z.string().max(3000).optional(),
  courseCode: z.string().max(80).optional(),
  qualificationCode: z.string().max(80).optional(),
  qpCode: z.string().max(80).optional(),
  sector: z.string().trim().min(1).max(120),
  nsqfLevel: z.number().int().min(1).max(10).optional(),
  duration: z.number().min(0).optional(),
  durationUnit: z.enum(["hours", "days", "weeks", "months"]).optional().default("hours"),
  learningOutcomes: z.array(z.string()).optional().default([]),
  skillsCovered: z.array(z.string()).optional().default([]),
  eligibility: z.string().max(1000).optional(),
  certificationInformation: z.string().max(1000).optional(),
  schemeAssociations: z
    .array(
      z.object({
        schemeName: z.string().min(1),
        schemeCode: z.string().optional(),
        evidenceUrl: z.string().optional(),
        verified: z.boolean().default(false),
      })
    )
    .optional()
    .default([]),
  providerInformation: z
    .object({
      name: z.string().min(1),
      website: z.string().optional(),
      accreditationId: z.string().optional(),
    })
    .optional(),
  verificationStatus: z
    .enum(["demo", "imported", "verified", "pending"])
    .optional()
    .default("pending"),
  sourceInformation: z
    .object({
      name: z.string().min(1),
      url: z.string().url().optional().or(z.literal("")),
      identifier: z.string().optional(),
    })
    .optional()
    .default({ name: "Admin Entry" }),
});

const centreSchema = z.object({
  centreName: z.string().trim().min(2).max(240),
  centreCode: z.string().max(80).optional(),
  description: z.string().max(2000).optional(),
  address: z.string().max(500).optional(),
  city: z.string().trim().min(1).max(120),
  district: z.string().max(120).optional(),
  state: z.string().trim().min(1).max(120),
  pinCode: z.string().max(12).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  contactInformation: z
    .object({
      phone: z.string().optional(),
      email: z.string().optional(),
      website: z.string().optional(),
      verified: z.boolean().default(false),
    })
    .optional(),
  affiliatedSchemes: z
    .array(
      z.object({
        schemeName: z.string().min(1),
        schemeCode: z.string().optional(),
        verified: z.boolean().default(false),
      })
    )
    .optional()
    .default([]),
  availableCourses: z.array(z.string()).optional().default([]),
  availabilityStatus: z
    .enum(["unknown", "verified_open", "verified_closed", "demo"])
    .optional()
    .default("unknown"),
  verificationStatus: z
    .enum(["demo", "imported", "verified", "pending"])
    .optional()
    .default("pending"),
  sourceInformation: z
    .object({
      name: z.string().min(1),
      url: z.string().url().optional().or(z.literal("")),
      identifier: z.string().optional(),
    })
    .optional()
    .default({ name: "Admin Entry" }),
});

// ─── Admin Courses ───────────────────────────────────────────────────────────

export async function adminListCourses(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, parseInt((req.query.page as string) ?? "1", 10) || 1);
    const limit = Math.min(100, parseInt((req.query.limit as string) ?? "20", 10) || 20);
    const search = req.query.search as string | undefined;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filter: Record<string, any> = {};
    if (search) filter.courseName = { $regex: search, $options: "i" };

    const total = await Course.countDocuments(filter);
    const courses = await Course.find(filter)
      .populate("sector", "name slug")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      success: true,
      data: courses,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

export async function adminCreateCourse(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = courseSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const d = parsed.data;
    const slug = slugify(d.courseName);
    const dup = await Course.findOne(
      d.courseCode ? { $or: [{ courseCode: d.courseCode }, { slug }] } : { slug }
    )
      .select("_id")
      .lean();

    if (dup) {
      return next(new AppError("A course with this slug or courseCode already exists.", 409));
    }

    const sectorSlug = slugify(d.sector);
    const sectorDoc = await Sector.findOneAndUpdate(
      { slug: sectorSlug },
      { $setOnInsert: { name: d.sector, slug: sectorSlug, isActive: true } },
      { upsert: true, returnDocument: "after" }
    );

    const course = await Course.create({
      ...d,
      slug,
      sector: sectorDoc._id,
      lastVerifiedAt: d.verificationStatus === "verified" ? new Date() : undefined,
      lastUpdatedAt: new Date(),
      isActive: true,
    });

    res.status(201).json({ success: true, data: course });
  } catch (err) {
    next(err);
  }
}

export async function adminUpdateCourse(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const parsed = courseSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const course = await Course.findById(id);
    if (!course) return next(new AppError("Course not found.", 404));

    const d = parsed.data;
    if (d.sector) {
      const sectorSlug = slugify(d.sector);
      const sectorDoc = await Sector.findOneAndUpdate(
        { slug: sectorSlug },
        { $setOnInsert: { name: d.sector, slug: sectorSlug, isActive: true } },
        { upsert: true, returnDocument: "after" }
      );
      course.sector = sectorDoc._id;
    }

    Object.assign(course, {
      ...d,
      sector: course.sector,
      lastUpdatedAt: new Date(),
      ...(d.verificationStatus === "verified" ? { lastVerifiedAt: new Date() } : {}),
    });

    await course.save();
    res.json({ success: true, data: course });
  } catch (err) {
    next(err);
  }
}

export async function adminDeactivateCourse(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const course = await Course.findByIdAndUpdate(
      id,
      { $set: { isActive: false, lastUpdatedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!course) return next(new AppError("Course not found.", 404));
    res.json({ success: true, message: "Course deactivated." });
  } catch (err) {
    next(err);
  }
}

export async function adminMapCourseSkill(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const courseId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const schema = z.object({
      skillId: z.string().min(1),
      learningOutcome: z.string().max(500).optional(),
      coverageLevel: z
        .enum(["introductory", "intermediate", "comprehensive"])
        .optional()
        .default("intermediate"),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const course = await Course.findById(courseId).select("_id").lean();
    if (!course) return next(new AppError("Course not found.", 404));

    const skill = await Skill.findById(parsed.data.skillId).select("_id").lean();
    if (!skill) return next(new AppError("Skill not found.", 404));

    const auth = getAuth(req);
    const link = await CourseSkill.findOneAndUpdate(
      { courseId, skillId: parsed.data.skillId },
      {
        $set: {
          learningOutcome: parsed.data.learningOutcome,
          coverageLevel: parsed.data.coverageLevel,
          sourceReference: `Admin: ${auth?.userId ?? "unknown"}`,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    res.json({ success: true, data: link });
  } catch (err) {
    next(err);
  }
}

export async function adminImportCourses(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.file) return next(new AppError("No file uploaded.", 400));
    const dryRun = req.query.preview === "true" || req.query.dryRun === "true";
    const result = await importCoursesFromFile(req.file, dryRun, req);
    res.json({ success: true, dryRun, data: result });
  } catch (err) {
    next(err);
  }
}

// ─── Admin Centres ───────────────────────────────────────────────────────────

export async function adminListCentres(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, parseInt((req.query.page as string) ?? "1", 10) || 1);
    const limit = Math.min(100, parseInt((req.query.limit as string) ?? "20", 10) || 20);
    const search = req.query.search as string | undefined;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filter: Record<string, any> = {};
    if (search) {
      filter.$or = [
        { centreName: { $regex: search, $options: "i" } },
        { city: { $regex: search, $options: "i" } },
      ];
    }

    const total = await TrainingCentre.countDocuments(filter);
    const centres = await TrainingCentre.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      success: true,
      data: centres,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

export async function adminCreateCentre(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = centreSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const d = parsed.data;
    const courseIds = d.availableCourses
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const centre = await TrainingCentre.create({
      ...d,
      availableCourses: courseIds,
      lastVerifiedAt: d.verificationStatus === "verified" ? new Date() : undefined,
      lastUpdatedAt: new Date(),
      isActive: true,
    });

    res.status(201).json({ success: true, data: centre });
  } catch (err) {
    next(err);
  }
}

export async function adminUpdateCentre(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const parsed = centreSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const centre = await TrainingCentre.findById(id);
    if (!centre) return next(new AppError("Training centre not found.", 404));

    Object.assign(centre, {
      ...parsed.data,
      lastUpdatedAt: new Date(),
      ...(parsed.data.verificationStatus === "verified" ? { lastVerifiedAt: new Date() } : {}),
    });

    await centre.save();
    res.json({ success: true, data: centre });
  } catch (err) {
    next(err);
  }
}

export async function adminDeactivateCentre(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const centre = await TrainingCentre.findByIdAndUpdate(
      id,
      { $set: { isActive: false, lastUpdatedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!centre) return next(new AppError("Training centre not found.", 404));
    res.json({ success: true, message: "Training centre deactivated." });
  } catch (err) {
    next(err);
  }
}

export async function adminImportCentres(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.file) return next(new AppError("No file uploaded.", 400));
    const dryRun = req.query.preview === "true" || req.query.dryRun === "true";
    const result = await importCentresFromFile(req.file, dryRun, req);
    res.json({ success: true, dryRun, data: result });
  } catch (err) {
    next(err);
  }
}

export async function adminUpdateCoursePortalLink(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid course ID.", 400));
    }

    const portalSchema = z.object({
      externalPortalType: z.enum(["SIDH", "NQR", "NSDC", "OTHER"]),
      externalPortalName: z.string().trim().min(2).max(200).optional(),
      externalPortalUrl: z.string().trim().url().optional().or(z.literal("")),
      externalSearchUrl: z.string().trim().url().optional().or(z.literal("")),
      externalLinkVerified: z.boolean().default(false),
    });

    const parsed = portalSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const d = parsed.data;
    if (d.externalPortalUrl && !isApprovedOfficialPortalUrl(d.externalPortalUrl)) {
      return next(
        new AppError(
          "Official portal URL must use HTTPS and belong to an approved government/NSDC domain (skillindiadigital.gov.in, kaushalverse.ncvet.gov.in, nsdcindia.org).",
          400
        )
      );
    }
    if (d.externalSearchUrl && !isApprovedOfficialPortalUrl(d.externalSearchUrl)) {
      return next(
        new AppError(
          "External search URL must use HTTPS and belong to an approved official domain.",
          400
        )
      );
    }

    const course = await Course.findByIdAndUpdate(
      id,
      {
        $set: {
          externalPortalType: d.externalPortalType,
          externalPortalName: d.externalPortalName,
          externalPortalUrl: d.externalPortalUrl || undefined,
          externalSearchUrl: d.externalSearchUrl || undefined,
          externalLinkVerified: d.externalLinkVerified,
          externalLinkLastVerifiedAt: d.externalLinkVerified ? new Date() : undefined,
          lastUpdatedAt: new Date(),
        },
      },
      { returnDocument: "after" }
    );

    if (!course) return next(new AppError("Course not found.", 404));
    res.json({ success: true, data: course });
  } catch (err) {
    next(err);
  }
}

export async function adminCourseImportHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, parseInt((req.query.page as string) ?? "1", 10) || 1);
    const limit = Math.min(50, parseInt((req.query.limit as string) ?? "20", 10) || 20);
    const total = await ImportHistory.countDocuments();
    const history = await ImportHistory.find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      success: true,
      data: history,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}
