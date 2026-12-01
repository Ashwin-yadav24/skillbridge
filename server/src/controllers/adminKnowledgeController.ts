/**
 * SkillBridge AI — Admin Knowledge Base Controller (Phase 9)
 *
 * Protected by requireAuth + requireRole("admin").
 */

import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import multer from "multer";
import { z } from "zod/v4";
import { KnowledgeDocument } from "../models/KnowledgeDocument";
import { KnowledgeChunk } from "../models/KnowledgeChunk";
import {
  ingestKnowledgeDocument,
  reindexKnowledgeDocument,
  syncDatabaseEntitiesToKnowledgeBase,
} from "../services/knowledgeIngestionService";
import { AppError } from "../middleware/errorHandler";

export const knowledgeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedExts = [".pdf", ".docx", ".csv", ".txt", ".md"];
    const ok = allowedExts.some((ext) => file.originalname.toLowerCase().endsWith(ext));
    if (ok) cb(null, true);
    else cb(new Error("Only PDF, DOCX, CSV, TXT, and MD files are allowed."));
  },
});

const ingestBodySchema = z.object({
  title: z.string().trim().min(2).max(300).optional(),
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
    .optional()
    .default("document"),
  verificationStatus: z
    .enum(["demo", "imported", "verified", "pending"])
    .optional()
    .default("imported"),
  sourceUrl: z.string().url().optional().or(z.literal("")),
  officialIdentifier: z.string().max(200).optional(),
  sectorName: z.string().max(120).optional(),
  rawText: z.string().max(50_000).optional(),
  syncDatabase: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === true || v === "true"),
});

export async function adminIngestKnowledge(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = ingestBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.issues.map((i) => i.message).join("; "), 400));
    }

    const d = parsed.data;

    if (d.syncDatabase) {
      const syncResult = await syncDatabaseEntitiesToKnowledgeBase();
      res.status(201).json({ success: true, data: syncResult });
      return;
    }

    if (!req.file && !d.rawText) {
      return next(
        new AppError("Upload a file (PDF/DOCX/CSV/TXT) or provide rawText.", 400)
      );
    }

    let fileType: "pdf" | "docx" | "csv" | "text" = "text";
    if (req.file) {
      const name = req.file.originalname.toLowerCase();
      if (name.endsWith(".pdf")) fileType = "pdf";
      else if (name.endsWith(".docx")) fileType = "docx";
      else if (name.endsWith(".csv")) fileType = "csv";
      else fileType = "text";
    }

    const result = await ingestKnowledgeDocument({
      title: d.title ?? req.file?.originalname ?? "Untitled Knowledge Document",
      category: d.category,
      verificationStatus: d.verificationStatus,
      sourceUrl: d.sourceUrl || undefined,
      officialIdentifier: d.officialIdentifier,
      sectorName: d.sectorName,
      fileType,
      buffer: req.file?.buffer,
      rawText: d.rawText,
    });

    res.status(result.duplicate ? 200 : 201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function adminListKnowledge(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, parseInt((req.query.page as string) ?? "1", 10) || 1);
    const limit = Math.min(50, parseInt((req.query.limit as string) ?? "20", 10) || 20);
    const total = await KnowledgeDocument.countDocuments();
    const docs = await KnowledgeDocument.find()
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      success: true,
      data: docs,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

export async function adminGetKnowledgeById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid knowledge document ID.", 400));
    }

    const doc = await KnowledgeDocument.findById(id).lean();
    if (!doc) return next(new AppError("Knowledge document not found.", 404));

    const chunks = await KnowledgeChunk.find({ documentId: doc._id })
      .select("-embedding")
      .sort({ chunkIndex: 1 })
      .lean();

    res.json({ success: true, data: { ...doc, chunks } });
  } catch (err) {
    next(err);
  }
}

export async function adminDeleteKnowledge(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid knowledge document ID.", 400));
    }

    const doc = await KnowledgeDocument.findById(id);
    if (!doc) return next(new AppError("Knowledge document not found.", 404));

    await KnowledgeChunk.deleteMany({ documentId: doc._id });
    await doc.deleteOne();

    res.json({ success: true, message: "Knowledge document and chunks deleted." });
  } catch (err) {
    next(err);
  }
}

export async function adminReindexKnowledge(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError("Invalid knowledge document ID.", 400));
    }

    const doc = await KnowledgeDocument.findById(id).select("_id").lean();
    if (!doc) return next(new AppError("Knowledge document not found.", 404));

    const result = await reindexKnowledgeDocument(id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}
