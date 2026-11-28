/**
 * SkillBridge AI — Course & Training Centre Import Service
 *
 * Supports CSV, JSON, and Excel imports with Zod validation, duplicate detection,
 * preview/dry-run mode, and ImportHistory audit logging.
 */

import { getAuth } from "@clerk/express";
import type { Request } from "express";
import { z } from "zod/v4";
import { parse as csvParse } from "csv-parse/sync";
import * as XLSX from "xlsx";
import { Sector } from "../models/Sector";
import { Skill } from "../models/Skill";
import { Course } from "../models/Course";
import { CourseSkill } from "../models/CourseSkill";
import { TrainingCentre } from "../models/TrainingCentre";
import { ImportHistory, type ImportFileType } from "../models/ImportHistory";

function slugify(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function normalizeSkillName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, " ");
}

function detectFileType(mimetype: string, originalname: string): ImportFileType {
  if (mimetype === "application/json" || originalname.endsWith(".json")) return "json";
  if (
    mimetype === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    mimetype === "application/vnd.ms-excel" ||
    originalname.endsWith(".xlsx") ||
    originalname.endsWith(".xls")
  ) {
    return "excel";
  }
  return "csv";
}

function parseBuffer(buffer: Buffer, fileType: ImportFileType): Record<string, unknown>[] {
  if (fileType === "json") {
    const parsed = JSON.parse(buffer.toString("utf-8"));
    return Array.isArray(parsed) ? parsed : [parsed];
  }
  if (fileType === "excel") {
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
  }
  return csvParse(buffer, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, unknown>[];
}

// ─── Course Import ───────────────────────────────────────────────────────────

const courseRowSchema = z.object({
  courseName: z.string().trim().min(2).max(240),
  sector: z.string().trim().min(1).max(120),
  description: z.string().max(3000).optional(),
  courseCode: z.string().max(80).optional(),
  qualificationCode: z.string().max(80).optional(),
  qpCode: z.string().max(80).optional(),
  nsqfLevel: z
    .union([z.number(), z.string()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === "" || v === null) return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : undefined;
    }),
  duration: z
    .union([z.number(), z.string()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === "" || v === null) return undefined;
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    }),
  durationUnit: z.enum(["hours", "days", "weeks", "months"]).optional().default("hours"),
  eligibility: z.string().max(1000).optional(),
  providerName: z.string().max(200).optional(),
  skills: z.string().optional(),
  learningOutcomes: z.string().optional(),
  schemeName: z.string().max(200).optional(),
  sourceName: z.string().max(200).optional(),
  sourceUrl: z.string().url().optional().or(z.literal("")),
  sourceIdentifier: z.string().max(200).optional(),
  verificationStatus: z
    .enum(["demo", "imported", "pending"])
    .optional()
    .default("imported"),
});

export interface CourseImportResult {
  total: number;
  inserted: number;
  updated: number;
  failed: number;
  errors: { row: number; field?: string; message: string }[];
  preview: { row: number; action: "insert" | "update" | "error"; title: string; reason?: string }[];
}

export async function importCoursesFromFile(
  file: Express.Multer.File,
  dryRun: boolean,
  req?: Request
): Promise<CourseImportResult> {
  const fileType = detectFileType(file.mimetype, file.originalname);
  const rows = parseBuffer(file.buffer, fileType);

  const result: CourseImportResult = {
    total: rows.length,
    inserted: 0,
    updated: 0,
    failed: 0,
    errors: [],
    preview: [],
  };

  for (let i = 0; i < rows.length; i++) {
    const rowNum = i + 1;
    const raw = rows[i];
    const parsed = courseRowSchema.safeParse(raw);

    if (!parsed.success) {
      result.failed++;
      const issue = parsed.error.issues[0];
      result.errors.push({
        row: rowNum,
        field: issue?.path?.join("."),
        message: issue?.message ?? "Validation failed",
      });
      result.preview.push({
        row: rowNum,
        action: "error",
        title: String(raw.courseName ?? `Row ${rowNum}`),
        reason: issue?.message ?? "Validation failed",
      });
      continue;
    }

    const data = parsed.data;
    const slug = slugify(data.courseName);
    const existing = await Course.findOne(
      data.courseCode
        ? { $or: [{ courseCode: data.courseCode }, { slug }] }
        : { slug }
    )
      .select("_id")
      .lean();

    if (dryRun) {
      result.preview.push({
        row: rowNum,
        action: existing ? "update" : "insert",
        title: data.courseName,
        reason: existing ? "Would update existing course" : "Would insert new course",
      });
      if (existing) result.updated++;
      else result.inserted++;
      continue;
    }

    try {
      const sectorSlug = slugify(data.sector);
      const sectorDoc = await Sector.findOneAndUpdate(
        { slug: sectorSlug },
        { $setOnInsert: { name: data.sector, slug: sectorSlug, isActive: true } },
        { upsert: true, returnDocument: "after" }
      );

      const skillsArr = data.skills
        ? data.skills.split(",").map((s) => s.trim()).filter(Boolean)
        : [];
      const outcomesArr = data.learningOutcomes
        ? data.learningOutcomes.split(";").map((s) => s.trim()).filter(Boolean)
        : [];

      const payload = {
        courseName: data.courseName,
        slug,
        description: data.description,
        courseCode: data.courseCode,
        qualificationCode: data.qualificationCode,
        qpCode: data.qpCode,
        sector: sectorDoc._id,
        nsqfLevel: data.nsqfLevel,
        duration: data.duration,
        durationUnit: data.durationUnit,
        eligibility: data.eligibility,
        skillsCovered: skillsArr,
        learningOutcomes: outcomesArr,
        providerInformation: { name: data.providerName ?? "Not specified" },
        schemeAssociations: data.schemeName
          ? [{ schemeName: data.schemeName, verified: false }]
          : [],
        sourceInformation: {
          name: data.sourceName ?? "Imported",
          url: data.sourceUrl || undefined,
          identifier: data.sourceIdentifier,
          importedAt: new Date(),
          lastSyncedAt: new Date(),
        },
        verificationStatus: data.verificationStatus,
        lastUpdatedAt: new Date(),
        isActive: true,
      };

      const courseDoc = existing
        ? await Course.findByIdAndUpdate(existing._id, { $set: payload }, { returnDocument: "after" })
        : await Course.create(payload);

      if (courseDoc) {
        for (const skName of skillsArr) {
          const norm = normalizeSkillName(skName);
          const skillDoc = await Skill.findOneAndUpdate(
            { normalizedName: norm },
            {
              $setOnInsert: {
                name: skName,
                normalizedName: norm,
                category: "General",
                verificationStatus: data.verificationStatus,
                sourceInformation: {
                  name: data.sourceName ?? "Imported",
                  importedAt: new Date(),
                },
              },
            },
            { upsert: true, returnDocument: "after" }
          );

          await CourseSkill.findOneAndUpdate(
            { courseId: courseDoc._id, skillId: skillDoc._id },
            {
              $setOnInsert: {
                courseId: courseDoc._id,
                skillId: skillDoc._id,
                coverageLevel: "intermediate",
                sourceReference: data.sourceName ?? "Imported",
              },
            },
            { upsert: true }
          );
        }
      }

      if (existing) result.updated++;
      else result.inserted++;
      result.preview.push({
        row: rowNum,
        action: existing ? "update" : "insert",
        title: data.courseName,
      });
    } catch (err) {
      result.failed++;
      result.errors.push({
        row: rowNum,
        message: err instanceof Error ? err.message : "Unknown error",
      });
      result.preview.push({
        row: rowNum,
        action: "error",
        title: data.courseName,
        reason: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  if (!dryRun && req) {
    const auth = getAuth(req);
    await ImportHistory.create({
      sourceName: `courses:${file.originalname}`,
      importedBy: auth?.userId ?? "unknown",
      fileType,
      totalRecords: result.total,
      inserted: result.inserted,
      updated: result.updated,
      skipped: 0,
      failed: result.failed,
      errors: result.errors,
      status: "committed",
      previewOnly: false,
    });
  }

  return result;
}

// ─── Training Centre Import ──────────────────────────────────────────────────

const centreRowSchema = z.object({
  centreName: z.string().trim().min(2).max(240),
  centreCode: z.string().max(80).optional(),
  address: z.string().max(500).optional(),
  city: z.string().trim().min(1).max(120),
  district: z.string().max(120).optional(),
  state: z.string().trim().min(1).max(120),
  pinCode: z.string().max(12).optional(),
  latitude: z
    .union([z.number(), z.string()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === "" || v === null) return undefined;
      const n = Number(v);
      return Number.isFinite(n) && n >= -90 && n <= 90 ? n : undefined;
    }),
  longitude: z
    .union([z.number(), z.string()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === "" || v === null) return undefined;
      const n = Number(v);
      return Number.isFinite(n) && n >= -180 && n <= 180 ? n : undefined;
    }),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional().or(z.literal("")),
  schemeName: z.string().max(200).optional(),
  sourceName: z.string().max(200).optional(),
  sourceUrl: z.string().url().optional().or(z.literal("")),
  verificationStatus: z
    .enum(["demo", "imported", "pending"])
    .optional()
    .default("imported"),
});

export async function importCentresFromFile(
  file: Express.Multer.File,
  dryRun: boolean,
  req?: Request
): Promise<CourseImportResult> {
  const fileType = detectFileType(file.mimetype, file.originalname);
  const rows = parseBuffer(file.buffer, fileType);

  const result: CourseImportResult = {
    total: rows.length,
    inserted: 0,
    updated: 0,
    failed: 0,
    errors: [],
    preview: [],
  };

  for (let i = 0; i < rows.length; i++) {
    const rowNum = i + 1;
    const raw = rows[i];
    const parsed = centreRowSchema.safeParse(raw);

    if (!parsed.success) {
      result.failed++;
      const issue = parsed.error.issues[0];
      result.errors.push({
        row: rowNum,
        field: issue?.path?.join("."),
        message: issue?.message ?? "Validation failed",
      });
      result.preview.push({
        row: rowNum,
        action: "error",
        title: String(raw.centreName ?? `Row ${rowNum}`),
        reason: issue?.message ?? "Validation failed",
      });
      continue;
    }

    const data = parsed.data;
    const existing = await TrainingCentre.findOne(
      data.centreCode
        ? { centreCode: data.centreCode }
        : { centreName: data.centreName, city: data.city }
    )
      .select("_id")
      .lean();

    if (dryRun) {
      result.preview.push({
        row: rowNum,
        action: existing ? "update" : "insert",
        title: data.centreName,
        reason: existing ? "Would update existing centre" : "Would insert new centre",
      });
      if (existing) result.updated++;
      else result.inserted++;
      continue;
    }

    try {
      const payload: Record<string, unknown> = {
        centreName: data.centreName,
        centreCode: data.centreCode,
        address: data.address,
        city: data.city,
        district: data.district,
        state: data.state,
        pinCode: data.pinCode,
        latitude: data.latitude,
        longitude: data.longitude,
        contactInformation: {
          phone: data.phone || undefined,
          email: data.email || undefined,
          verified: false,
        },
        affiliatedSchemes: data.schemeName
          ? [{ schemeName: data.schemeName, verified: false }]
          : [],
        availabilityStatus: data.verificationStatus === "demo" ? "demo" : "unknown",
        sourceInformation: {
          name: data.sourceName ?? "Imported",
          url: data.sourceUrl || undefined,
          importedAt: new Date(),
          lastSyncedAt: new Date(),
        },
        verificationStatus: data.verificationStatus,
        lastUpdatedAt: new Date(),
        isActive: true,
      };

      if (typeof data.latitude === "number" && typeof data.longitude === "number") {
        payload.location = { type: "Point", coordinates: [data.longitude, data.latitude] };
      }

      if (existing) {
        await TrainingCentre.findByIdAndUpdate(existing._id, { $set: payload });
        result.updated++;
      } else {
        await TrainingCentre.create(payload);
        result.inserted++;
      }

      result.preview.push({
        row: rowNum,
        action: existing ? "update" : "insert",
        title: data.centreName,
      });
    } catch (err) {
      result.failed++;
      result.errors.push({
        row: rowNum,
        message: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  if (!dryRun && req) {
    const auth = getAuth(req);
    await ImportHistory.create({
      sourceName: `centres:${file.originalname}`,
      importedBy: auth?.userId ?? "unknown",
      fileType,
      totalRecords: result.total,
      inserted: result.inserted,
      updated: result.updated,
      skipped: 0,
      failed: result.failed,
      errors: result.errors,
      status: "committed",
      previewOnly: false,
    });
  }

  return result;
}
