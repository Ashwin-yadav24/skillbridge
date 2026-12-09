/**
 * SkillBridge AI — Verified Opportunity Import Service
 *
 * Imports verified official government opportunities from CSV or JSON.
 * - Validates official HTTPS URLs against approved government domains.
 * - Rejects expired deadlines marked as "open".
 * - Deduplicates by official qualificationId or normalized title + officialSource.
 * - Preserves ImportHistory for auditability.
 */

import { parse as parseCsv } from "csv-parse/sync";
import { z } from "zod/v4";
import mongoose from "mongoose";
import { Opportunity } from "../models/Opportunity";
import { ImportHistory } from "../models/ImportHistory";
import { isApprovedOfficialPortalUrl } from "../config/officialPortals";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const opportunityRecordSchema = z.object({
  title: z.string().trim().min(2).max(240),
  description: z.string().trim().max(2000).optional(),
  occupationId: z.string().trim().optional(),
  occupationTitle: z.string().trim().max(200).optional(),
  sector: z.string().trim().min(1).max(120),
  qualificationId: z.string().trim().max(100).optional(),
  requiredSkills: z
    .union([z.array(z.string().trim()), z.string()])
    .optional(),
  nsqfLevel: z.union([z.number(), z.string()]).optional(),
  duration: z.string().trim().max(120).optional(),
  eligibility: z.string().trim().max(400).optional(),
  enrolmentStatus: z
    .enum(["open", "closed", "upcoming", "unknown"])
    .optional()
    .default("unknown"),
  applicationDeadline: z.string().trim().optional(),
  trainingProvider: z.string().trim().max(200).optional(),
  officialSource: z.string().trim().min(2).max(160),
  officialUrl: z
    .string()
    .trim()
    .url("Valid HTTPS URL is required")
    .refine(isApprovedOfficialPortalUrl, {
      message:
        "URL must use HTTPS and belong to an approved official portal domain (skillindiadigital.gov.in, kaushalverse.ncvet.gov.in, nsdcindia.org).",
    }),
  sourceType: z
    .enum(["direct_opportunity", "portal_discovery"])
    .optional()
    .default("portal_discovery"),
  pmkvyAssociated: z.union([z.boolean(), z.string()]).optional().default(false),
  verificationStatus: z
    .enum(["verified", "pending", "expired", "unverified"])
    .optional()
    .default("pending"),
  lastVerifiedAt: z.string().trim().optional(),
});

export interface OpportunityImportSummary {
  dryRun: boolean;
  totalRecords: number;
  insertedCount: number;
  updatedCount: number;
  failedCount: number;
  invalidRecords: Array<{ row: number; title?: string; reasons: string[] }>;
}

export async function importOpportunitiesFromBuffer(params: {
  buffer: Buffer;
  fileName: string;
  importedBy: string;
  dryRun?: boolean;
}): Promise<OpportunityImportSummary> {
  const dryRun = Boolean(params.dryRun);
  const ext = params.fileName.toLowerCase().split(".").pop();

  let rawRows: unknown[] = [];
  if (ext === "json") {
    const parsed = JSON.parse(params.buffer.toString("utf8"));
    rawRows = Array.isArray(parsed) ? parsed : [parsed];
  } else if (ext === "csv") {
    rawRows = parseCsv(params.buffer.toString("utf8"), {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });
  } else {
    throw new Error("Unsupported file format. Upload .json or .csv.");
  }

  let insertedCount = 0;
  let updatedCount = 0;
  const invalidRecords: Array<{ row: number; title?: string; reasons: string[] }> = [];

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i] as Record<string, unknown>;
    const parsed = opportunityRecordSchema.safeParse(row);
    if (!parsed.success) {
      invalidRecords.push({
        row: i + 1,
        title: typeof row?.title === "string" ? row.title : undefined,
        reasons: parsed.error.issues.map((iss) => `${iss.path.join(".")}: ${iss.message}`),
      });
      continue;
    }

    const d = parsed.data;
    const deadlineDate = d.applicationDeadline
      ? new Date(d.applicationDeadline)
      : undefined;
    if (deadlineDate && Number.isNaN(deadlineDate.getTime())) {
      invalidRecords.push({
        row: i + 1,
        title: d.title,
        reasons: ["applicationDeadline: Invalid date format"],
      });
      continue;
    }

    const isExpired =
      d.verificationStatus === "expired" ||
      (deadlineDate !== undefined && deadlineDate.getTime() < Date.now());

    if (isExpired && d.enrolmentStatus === "open") {
      invalidRecords.push({
        row: i + 1,
        title: d.title,
        reasons: ["Expired opportunities cannot be marked with enrolmentStatus 'open'."],
      });
      continue;
    }

    const skillsArray = Array.isArray(d.requiredSkills)
      ? d.requiredSkills.filter(Boolean)
      : typeof d.requiredSkills === "string"
      ? d.requiredSkills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const nsqfNum =
      typeof d.nsqfLevel === "number"
        ? d.nsqfLevel
        : typeof d.nsqfLevel === "string" && d.nsqfLevel.trim()
        ? Number(d.nsqfLevel)
        : undefined;

    const pmkvyBool =
      typeof d.pmkvyAssociated === "boolean"
        ? d.pmkvyAssociated
        : String(d.pmkvyAssociated).toLowerCase() === "true";

    const occObjectId =
      d.occupationId && mongoose.isValidObjectId(d.occupationId)
        ? new mongoose.Types.ObjectId(d.occupationId)
        : undefined;

    const dedupeQuery = d.qualificationId
      ? { qualificationId: d.qualificationId }
      : { slug: slugify(`${d.title}-${d.officialSource}`) };

    const existing = await Opportunity.findOne(dedupeQuery).lean();

    if (!dryRun) {
      const payload = {
        title: d.title,
        slug: existing?.slug ?? slugify(`${d.title}-${d.officialSource}`),
        description: d.description,
        occupationId: occObjectId,
        occupationTitle: d.occupationTitle,
        sector: d.sector,
        qualificationId: d.qualificationId,
        requiredSkills: skillsArray,
        nsqfLevel: nsqfNum && !Number.isNaN(nsqfNum) ? nsqfNum : undefined,
        duration: d.duration,
        eligibility: d.eligibility,
        enrolmentStatus: isExpired ? "closed" : d.enrolmentStatus,
        applicationDeadline: deadlineDate,
        trainingProvider: d.trainingProvider,
        officialSource: d.officialSource,
        officialUrl: d.officialUrl,
        sourceType: d.sourceType,
        pmkvyAssociated: pmkvyBool,
        verificationStatus: isExpired ? "expired" : d.verificationStatus,
        lastVerifiedAt: d.lastVerifiedAt ? new Date(d.lastVerifiedAt) : new Date(),
        isActive: !isExpired,
      };

      if (existing) {
        await Opportunity.updateOne({ _id: existing._id }, { $set: payload });
      } else {
        await Opportunity.create(payload);
      }
    }

    if (existing) updatedCount += 1;
    else insertedCount += 1;
  }

  if (!dryRun) {
    await ImportHistory.create({
      sourceName: `Opportunities Import (${params.fileName})`,
      sourceUrl: "https://www.skillindiadigital.gov.in/",
      importedBy: params.importedBy,
      fileType: ext === "json" ? "json" : "csv",
      totalRecords: rawRows.length,
      inserted: insertedCount,
      updated: updatedCount,
      skipped: 0,
      failed: invalidRecords.length,
      errors: invalidRecords.map((r) => ({
        row: r.row,
        message: r.reasons.join("; "),
      })),
      status: "committed",
      previewOnly: false,
    });
  }

  return {
    dryRun,
    totalRecords: rawRows.length,
    insertedCount,
    updatedCount,
    failedCount: invalidRecords.length,
    invalidRecords,
  };
}
