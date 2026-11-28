/**
 * SkillBridge AI — Training Centre Controller (Public Read)
 */

import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import { z } from "zod/v4";
import { TrainingCentre } from "../models/TrainingCentre";
import { Course } from "../models/Course";
import { Sector } from "../models/Sector";
import { AppError } from "../middleware/errorHandler";

const centreListQuerySchema = z.object({
  search: z.string().max(200).optional(),
  city: z.string().max(120).optional(),
  district: z.string().max(120).optional(),
  state: z.string().max(120).optional(),
  pinCode: z.string().max(12).optional(),
  courseId: z.string().optional(),
  sector: z.string().max(120).optional(),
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
});

const nearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().min(1).max(500).optional().default(50),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export async function getCentres(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = centreListQuerySchema.safeParse(req.query);
    if (!query.success) {
      return next(new AppError("Invalid training centre query parameters.", 400));
    }

    const {
      search,
      city,
      district,
      state,
      pinCode,
      courseId,
      sector,
      scheme,
      pmkvy,
      verificationStatus,
      page,
      limit,
    } = query.data;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filter: Record<string, any> = { isActive: true };

    if (search) {
      filter.$or = [
        { centreName: { $regex: search, $options: "i" } },
        { city: { $regex: search, $options: "i" } },
        { district: { $regex: search, $options: "i" } },
        { state: { $regex: search, $options: "i" } },
        { pinCode: { $regex: search, $options: "i" } },
      ];
    }

    if (city) filter.city = { $regex: city, $options: "i" };
    if (district) filter.district = { $regex: district, $options: "i" };
    if (state) filter.state = { $regex: state, $options: "i" };
    if (pinCode) filter.pinCode = pinCode.trim();
    if (verificationStatus) filter.verificationStatus = verificationStatus;

    if (courseId && mongoose.Types.ObjectId.isValid(courseId)) {
      filter.availableCourses = new mongoose.Types.ObjectId(courseId);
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

      const sectorCourseIds = await Course.distinct("_id", {
        sector: sectorDoc._id,
        isActive: true,
      });
      filter.availableCourses = { $in: sectorCourseIds };
    }

    if (pmkvy) {
      filter.affiliatedSchemes = {
        $elemMatch: {
          schemeName: { $regex: "pmkvy", $options: "i" },
          verified: true,
        },
      };
    } else if (scheme) {
      filter["affiliatedSchemes.schemeName"] = { $regex: scheme, $options: "i" };
    }

    const total = await TrainingCentre.countDocuments(filter);
    const centres = await TrainingCentre.find(filter)
      .populate("availableCourses", "courseName slug nsqfLevel")
      .sort({ state: 1, city: 1, centreName: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      success: true,
      data: centres,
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

export async function getNearbyCentres(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = nearbyQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return next(
        new AppError(
          "Valid numeric lat and lng query parameters are required for nearby search.",
          400
        )
      );
    }

    const { lat, lng, radiusKm, limit } = parsed.data;

    // Only query centres that actually have valid GeoJSON coordinates
    const centres = await TrainingCentre.aggregate([
      {
        $geoNear: {
          near: { type: "Point", coordinates: [lng, lat] },
          distanceField: "distanceMeters",
          maxDistance: radiusKm * 1000,
          spherical: true,
          query: {
            isActive: true,
            "location.coordinates": { $exists: true, $ne: [] },
          },
        },
      },
      { $limit: limit },
    ]);

    res.json({ success: true, data: centres });
  } catch (err) {
    next(err);
  }
}

export async function getCentreById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid centre ID.", 400));
    }

    const centre = await TrainingCentre.findOne({ _id: id, isActive: true })
      .populate("availableCourses", "courseName slug nsqfLevel duration durationUnit verificationStatus")
      .lean();

    if (!centre) {
      return next(new AppError("Training centre not found.", 404));
    }

    res.json({ success: true, data: centre });
  } catch (err) {
    next(err);
  }
}

export async function getCentreCourses(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid centre ID.", 400));
    }

    const centre = await TrainingCentre.findOne({ _id: id, isActive: true })
      .select("availableCourses")
      .lean();

    if (!centre) {
      return next(new AppError("Training centre not found.", 404));
    }

    const courses = await Course.find({
      _id: { $in: centre.availableCourses },
      isActive: true,
    })
      .populate("sector", "name slug")
      .lean();

    res.json({ success: true, data: courses });
  } catch (err) {
    next(err);
  }
}
