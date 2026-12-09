/**
 * SkillBridge AI — Opportunities Controller (Public + Admin)
 *
 * Manages verified PMKVY and government skill-development opportunities.
 * Never exposes expired opportunities as "open" and enforces HTTPS approved-domain URLs.
 */

import { Request, Response, NextFunction } from "express";
import { z } from "zod/v4";
import mongoose from "mongoose";
import { Opportunity } from "../models/Opportunity";
import { isApprovedOfficialPortalUrl } from "../config/officialPortals";
import { importOpportunitiesFromBuffer } from "../services/opportunityImportService";
import { AppError } from "../middleware/errorHandler";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function buildEffectiveFilter(query: Request["query"], forceOpen = false): Record<string, unknown> {
  const filter: Record<string, unknown> = { isActive: true };
  const now = new Date();

  const search = String(query.search ?? "").trim();
  const sector = String(query.sector ?? "").trim();
  const occupation = String(query.occupation ?? "").trim();
  const nsqfLevel = String(query.nsqfLevel ?? "").trim();
  const pmkvyAssociated = String(query.pmkvyAssociated ?? "").trim();
  const enrolmentStatus = forceOpen
    ? "open"
    : String(query.enrolmentStatus ?? "").trim();

  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { title: rx },
      { description: rx },
      { requiredSkills: rx },
      { sector: rx },
      { occupationTitle: rx },
      { qualificationId: rx },
    ];
  }

  if (sector) {
    filter.sector = new RegExp(`^${escapeRegex(sector)}$`, "i");
  }

  if (occupation) {
    if (mongoose.isValidObjectId(occupation)) {
      filter.occupationId = new mongoose.Types.ObjectId(occupation);
    } else {
      filter.occupationTitle = new RegExp(escapeRegex(occupation), "i");
    }
  }

  if (nsqfLevel) {
    const lvl = Number(nsqfLevel);
    if (!Number.isNaN(lvl)) filter.nsqfLevel = lvl;
  }

  if (pmkvyAssociated === "true") {
    filter.pmkvyAssociated = true;
  } else if (pmkvyAssociated === "false") {
    filter.pmkvyAssociated = false;
  }

  if (enrolmentStatus && ["open", "closed", "upcoming", "unknown"].includes(enrolmentStatus)) {
    filter.enrolmentStatus = enrolmentStatus;
    if (enrolmentStatus === "open") {
      // Never return expired opportunities as open
      filter.verificationStatus = { $ne: "expired" };
      filter.$and = [
        ...(Array.isArray(filter.$and) ? filter.$and : []),
        {
          $or: [
            { applicationDeadline: { $exists: false } },
            { applicationDeadline: null },
            { applicationDeadline: { $gte: now } },
          ],
        },
      ];
    }
  }

  return filter;
}

/**
 * GET /api/opportunities
 * GET /api/opportunities/search
 */
export async function listOpportunities(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit ?? "12"), 10) || 12));
    const sortBy = String(req.query.sortBy ?? "lastVerifiedAt");

    const filter = buildEffectiveFilter(req.query);
    const sort: Record<string, 1 | -1> =
      sortBy === "title" ? { title: 1 } : { lastVerifiedAt: -1, title: 1 };

    const [items, total, sectors] = await Promise.all([
      Opportunity.find(filter)
        .populate("occupationId", "title qpCode nsqfLevel")
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Opportunity.countDocuments(filter),
      Opportunity.distinct("sector", { isActive: true }),
    ]);

    res.status(200).json({
      success: true,
      data: items,
      sectors: sectors.sort(),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/opportunities/open
 */
export async function listOpenOpportunities(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit ?? "12"), 10) || 12));
    const filter = buildEffectiveFilter(req.query, true);

    const [items, total] = await Promise.all([
      Opportunity.find(filter)
        .populate("occupationId", "title qpCode nsqfLevel")
        .sort({ lastVerifiedAt: -1, title: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Opportunity.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/opportunities/:id
 */
export async function getOpportunityById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id ?? "");
    const query = mongoose.isValidObjectId(id) ? { _id: id } : { slug: id };
    const doc = await Opportunity.findOne(query)
      .populate("occupationId", "title qpCode nsqfLevel")
      .lean();
    if (!doc) {
      return next(new AppError("Opportunity not found.", 404));
    }
    res.status(200).json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
}

// ── Admin Opportunity Management ──────────────────────────────────────────────

const opportunityBodySchema = z.object({
  title: z.string().trim().min(2).max(240),
  description: z.string().trim().max(2000).optional(),
  occupationId: z.string().trim().optional(),
  occupationTitle: z.string().trim().max(200).optional(),
  sector: z.string().trim().min(1).max(120),
  qualificationId: z.string().trim().max(100).optional(),
  requiredSkills: z.array(z.string().trim()).max(30).optional(),
  nsqfLevel: z.number().min(1).max(10).optional(),
  duration: z.string().trim().max(120).optional(),
  eligibility: z.string().trim().max(400).optional(),
  enrolmentStatus: z.enum(["open", "closed", "upcoming", "unknown"]).optional(),
  applicationDeadline: z.string().trim().optional(),
  trainingProvider: z.string().trim().max(200).optional(),
  officialSource: z.string().trim().min(2).max(160),
  officialUrl: z
    .string()
    .trim()
    .url("Valid HTTPS URL is required")
    .refine(isApprovedOfficialPortalUrl, {
      message:
        "officialUrl must use HTTPS and belong to an approved official portal domain.",
    }),
  sourceType: z.enum(["direct_opportunity", "portal_discovery"]).optional(),
  pmkvyAssociated: z.boolean().optional(),
  verificationStatus: z.enum(["verified", "pending", "expired", "unverified"]).optional(),
});

export async function adminCreateOpportunity(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = opportunityBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return next(
        new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400)
      );
    }

    const d = parsed.data;
    const deadlineDate = d.applicationDeadline
      ? new Date(d.applicationDeadline)
      : undefined;
    if (deadlineDate && Number.isNaN(deadlineDate.getTime())) {
      return next(new AppError("Invalid applicationDeadline date.", 400));
    }

    const isExpired =
      d.verificationStatus === "expired" ||
      (deadlineDate !== undefined && deadlineDate.getTime() < Date.now());
    if (isExpired && d.enrolmentStatus === "open") {
      return next(
        new AppError("Expired opportunities cannot be marked as 'open'.", 400)
      );
    }

    if (d.qualificationId) {
      const dup = await Opportunity.findOne({ qualificationId: d.qualificationId }).lean();
      if (dup) {
        return next(
          new AppError(
            `An opportunity with qualificationId "${d.qualificationId}" already exists.`,
            409
          )
        );
      }
    }

    const created = await Opportunity.create({
      ...d,
      slug: `${slugify(d.title)}-${Date.now().toString(36)}`,
      occupationId:
        d.occupationId && mongoose.isValidObjectId(d.occupationId)
          ? new mongoose.Types.ObjectId(d.occupationId)
          : undefined,
      applicationDeadline: deadlineDate,
      enrolmentStatus: isExpired ? "closed" : d.enrolmentStatus ?? "unknown",
      verificationStatus: isExpired ? "expired" : d.verificationStatus ?? "pending",
      lastVerifiedAt: new Date(),
      isActive: !isExpired,
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

export async function adminUpdateOpportunity(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id ?? "");
    if (!mongoose.isValidObjectId(id)) {
      return next(new AppError("Invalid opportunity ID.", 400));
    }

    const parsed = opportunityBodySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return next(
        new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400)
      );
    }

    const update: Record<string, unknown> = {
      ...parsed.data,
      lastVerifiedAt: new Date(),
    };
    if (parsed.data.applicationDeadline !== undefined) {
      update.applicationDeadline = parsed.data.applicationDeadline
        ? new Date(parsed.data.applicationDeadline)
        : null;
    }

    const updated = await Opportunity.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true }
    );
    if (!updated) {
      return next(new AppError("Opportunity not found.", 404));
    }

    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

export async function adminDeleteOpportunity(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id ?? "");
    if (!mongoose.isValidObjectId(id)) {
      return next(new AppError("Invalid opportunity ID.", 400));
    }

    const updated = await Opportunity.findByIdAndUpdate(
      id,
      { $set: { isActive: false } },
      { new: true }
    );
    if (!updated) {
      return next(new AppError("Opportunity not found.", 404));
    }

    res.status(200).json({ success: true, message: "Opportunity deactivated." });
  } catch (err) {
    next(err);
  }
}

export async function adminImportOpportunities(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.file) {
      return next(new AppError("Please upload a CSV or JSON file.", 400));
    }
    const dryRun = String(req.query.preview ?? "") === "true";
    const summary = await importOpportunitiesFromBuffer({
      buffer: req.file.buffer,
      fileName: req.file.originalname,
      importedBy: req.auth?.userId ?? "admin",
      dryRun,
    });
    res.status(200).json({ success: true, dryRun, data: summary });
  } catch (err) {
    next(err);
  }
}
