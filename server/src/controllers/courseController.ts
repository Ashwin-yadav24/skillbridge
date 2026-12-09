/**
 * SkillBridge AI — Course Controller (Public Read)
 */

import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import { z } from "zod/v4";
import { Course } from "../models/Course";
import { CourseSkill } from "../models/CourseSkill";
import { Sector } from "../models/Sector";
import { Skill } from "../models/Skill";
import { TrainingCentre } from "../models/TrainingCentre";
import { AppError } from "../middleware/errorHandler";
import { OFFICIAL_PORTALS } from "../config/officialPortals";
import { selectOfficialPortalForCourse } from "../services/portalSelectionService";

const listQuerySchema = z.object({
  search: z.string().max(200).optional(),
  sector: z.string().max(120).optional(),
  nsqfLevel: z.string().optional(),
  skill: z.string().max(120).optional(),
  qualificationCode: z.string().max(80).optional(),
  scheme: z.string().max(120).optional(),
  pmkvy: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  verificationStatus: z
    .enum(["demo", "imported", "verified", "pending"])
    .optional(),
  page: z
    .string()
    .optional()
    .transform((v) => Math.max(1, parseInt(v ?? "1", 10) || 1)),
  limit: z
    .string()
    .optional()
    .transform((v) => Math.min(100, Math.max(1, parseInt(v ?? "20", 10) || 20))),
  sortBy: z
    .enum(["courseName", "nsqfLevel", "duration", "createdAt"])
    .optional()
    .default("courseName"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("asc"),
});

export async function getCourses(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = listQuerySchema.safeParse(req.query);
    if (!query.success) {
      return next(new AppError("Invalid course query parameters.", 400));
    }

    const {
      search,
      sector,
      nsqfLevel,
      skill,
      qualificationCode,
      scheme,
      pmkvy,
      verificationStatus,
      page,
      limit,
      sortBy,
      sortOrder,
    } = query.data;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filter: Record<string, any> = { isActive: true };

    if (search) {
      filter.$or = [
        { courseName: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
        { skillsCovered: { $regex: search, $options: "i" } },
      ];
    }

    if (nsqfLevel) {
      const lvl = parseInt(nsqfLevel, 10);
      if (!Number.isNaN(lvl)) filter.nsqfLevel = lvl;
    }

    if (qualificationCode) {
      filter.$or = [
        ...(filter.$or ?? []),
        { qualificationCode: { $regex: qualificationCode, $options: "i" } },
        { qpCode: { $regex: qualificationCode, $options: "i" } },
      ];
    }

    if (verificationStatus) {
      filter.verificationStatus = verificationStatus;
    }

    if (pmkvy) {
      filter.schemeAssociations = {
        $elemMatch: {
          schemeName: { $regex: "pmkvy", $options: "i" },
          verified: true,
        },
      };
    } else if (scheme) {
      filter["schemeAssociations.schemeName"] = { $regex: scheme, $options: "i" };
    }

    if (sector) {
      const sectorDoc = await Sector.findOne({
        $or: [
          { slug: sector.toLowerCase() },
          { name: { $regex: `^${sector}$`, $options: "i" } },
        ],
      })
        .select("_id")
        .lean();

      if (!sectorDoc) {
        res.json({
          success: true,
          data: [],
          pagination: { total: 0, page, limit, pages: 0 },
        });
        return;
      }
      filter.sector = sectorDoc._id;
    }

    if (skill) {
      const skillDocs = await Skill.find({
        $or: [
          { normalizedName: { $regex: skill, $options: "i" } },
          { name: { $regex: skill, $options: "i" } },
        ],
      })
        .select("_id")
        .lean();

      if (skillDocs.length > 0) {
        const links = await CourseSkill.find({
          skillId: { $in: skillDocs.map((s) => s._id) },
        })
          .select("courseId")
          .lean();
        const linkedCourseIds = links.map((l) => l.courseId);
        filter._id = { $in: linkedCourseIds };
      } else {
        filter.skillsCovered = { $regex: skill, $options: "i" };
      }
    }

    const sortDir = sortOrder === "desc" ? -1 : 1;
    const total = await Course.countDocuments(filter);
    const courses = await Course.find(filter)
      .populate("sector", "name slug")
      .sort({ [sortBy]: sortDir })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    const enriched = courses.map((c) => ({
      ...c,
      resolvedPortal: selectOfficialPortalForCourse(c),
    }));

    res.json({
      success: true,
      data: enriched,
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

export async function getCourseSectors(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const sectorIds = await Course.distinct("sector", { isActive: true });
    const sectors = await Sector.find({ _id: { $in: sectorIds }, isActive: true })
      .select("name slug")
      .sort({ name: 1 })
      .lean();
    res.json({ success: true, data: sectors });
  } catch (err) {
    next(err);
  }
}

export async function getCourseSkillsList(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const skillIds = await CourseSkill.distinct("skillId");
    const skills = await Skill.find({ _id: { $in: skillIds } })
      .select("name normalizedName category")
      .sort({ name: 1 })
      .limit(200)
      .lean();
    res.json({ success: true, data: skills });
  } catch (err) {
    next(err);
  }
}

export async function getCourseById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const course = await Course.findOne({
      $or: [
        ...(mongoose.Types.ObjectId.isValid(id) ? [{ _id: id }] : []),
        { slug: id },
      ],
      isActive: true,
    })
      .populate("sector", "name slug")
      .lean();

    if (!course) {
      return next(new AppError("Course not found.", 404));
    }

    const courseSkills = await CourseSkill.find({ courseId: course._id })
      .populate("skillId", "name category normalizedName")
      .lean();

    res.json({
      success: true,
      data: {
        ...course,
        mappedSkills: courseSkills,
        resolvedPortal: selectOfficialPortalForCourse(course),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getOfficialPortals(
  _req: Request,
  res: Response
): Promise<void> {
  res.json({
    success: true,
    data: Object.values(OFFICIAL_PORTALS),
  });
}

export async function getCourseCentres(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const course = await Course.findOne({
      $or: [
        ...(mongoose.Types.ObjectId.isValid(id) ? [{ _id: id }] : []),
        { slug: id },
      ],
      isActive: true,
    })
      .select("_id")
      .lean();

    if (!course) {
      return next(new AppError("Course not found.", 404));
    }

    const centres = await TrainingCentre.find({
      availableCourses: course._id,
      isActive: true,
    })
      .sort({ state: 1, city: 1, centreName: 1 })
      .limit(50)
      .lean();

    res.json({ success: true, data: centres });
  } catch (err) {
    next(err);
  }
}
