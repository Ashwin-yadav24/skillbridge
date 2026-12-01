/**
 * SkillBridge AI — Semantic Search Controller (Phase 9)
 */

import { Request, Response, NextFunction } from "express";
import { z } from "zod/v4";
import { semanticSearch } from "../services/semanticSearchService";
import type { KnowledgeCategory } from "../models/KnowledgeDocument";
import { AppError } from "../middleware/errorHandler";

const searchQuerySchema = z.object({
  q: z.string().trim().min(1, "Search query 'q' is required").max(300),
  category: z
    .enum([
      "occupation",
      "skill",
      "course",
      "centre",
      "qualification",
      "pmkvy_guide",
      "document",
    ])
    .optional(),
  sector: z.string().trim().max(120).optional(),
  nsqfLevel: z.coerce.number().int().min(1).max(10).optional(),
  qualificationCode: z.string().trim().max(80).optional(),
  verificationStatus: z
    .enum(["demo", "imported", "verified", "pending"])
    .optional(),
  limit: z.coerce.number().int().min(1).max(30).optional().default(10),
});

async function runSearchWithCategory(
  req: Request,
  res: Response,
  next: NextFunction,
  forcedCategory?: KnowledgeCategory
): Promise<void> {
  try {
    const parsed = searchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const { q, category, sector, nsqfLevel, qualificationCode, verificationStatus, limit } =
      parsed.data;

    const out = await semanticSearch(q, {
      category: forcedCategory ?? category,
      sector,
      nsqfLevel,
      qualificationCode,
      verificationStatus,
      limit,
    });

    res.json({
      success: true,
      retrievalMethod: out.retrievalMethod,
      data: out.results,
    });
  } catch (err) {
    next(err);
  }
}

export const searchAll = (req: Request, res: Response, next: NextFunction) =>
  runSearchWithCategory(req, res, next);

export const searchOccupationsSemantic = (
  req: Request,
  res: Response,
  next: NextFunction
) => runSearchWithCategory(req, res, next, "occupation");

export const searchCoursesSemantic = (
  req: Request,
  res: Response,
  next: NextFunction
) => runSearchWithCategory(req, res, next, "course");

export const searchSkillsSemantic = (
  req: Request,
  res: Response,
  next: NextFunction
) => runSearchWithCategory(req, res, next, "skill");
