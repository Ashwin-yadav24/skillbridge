import mongoose, { Document, Schema, Types } from "mongoose";
import type { KnowledgeCategory } from "./KnowledgeDocument";

/**
 * SkillBridge AI — KnowledgeChunk Model (Phase 9)
 *
 * Stores chunked text and Gemini embedding vectors for semantic search & RAG.
 */

export interface IKnowledgeChunk extends Document {
  documentId: Types.ObjectId;
  chunkIndex: number;
  content: string;
  pageNumber?: number;
  sectionTitle?: string;
  sourceTitle: string;
  sourceUrl?: string;
  officialIdentifier?: string;
  category: KnowledgeCategory;
  verificationStatus: "demo" | "imported" | "verified" | "pending";
  referenceId?: Types.ObjectId;
  referenceModel?: "Occupation" | "Course" | "Skill" | "TrainingCentre";
  sectorName?: string;
  nsqfLevel?: number;
  qualificationCode?: string;
  embedding: number[];
  embeddingModel?: string;
  lastUpdatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const knowledgeChunkSchema = new Schema<IKnowledgeChunk>(
  {
    documentId: {
      type: Schema.Types.ObjectId,
      ref: "KnowledgeDocument",
      required: true,
    },
    chunkIndex: { type: Number, required: true, min: 0 },
    content: { type: String, required: true, maxlength: 4000 },
    pageNumber: { type: Number, min: 1 },
    sectionTitle: { type: String, trim: true },
    sourceTitle: { type: String, required: true, trim: true },
    sourceUrl: { type: String, trim: true },
    officialIdentifier: { type: String, trim: true },
    category: {
      type: String,
      enum: [
        "occupation",
        "skill",
        "course",
        "centre",
        "qualification",
        "pmkvy_guide",
        "document",
      ],
      required: true,
    },
    verificationStatus: {
      type: String,
      enum: ["demo", "imported", "verified", "pending"],
      default: "pending",
    },
    referenceId: { type: Schema.Types.ObjectId },
    referenceModel: {
      type: String,
      enum: ["Occupation", "Course", "Skill", "TrainingCentre"],
    },
    sectorName: { type: String, trim: true },
    nsqfLevel: { type: Number },
    qualificationCode: { type: String, trim: true },
    embedding: { type: [Number], default: [] },
    embeddingModel: { type: String },
    lastUpdatedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        (ret as Record<string, unknown>).__v = undefined;
        // Avoid sending huge embedding arrays in default JSON responses
        (ret as Record<string, unknown>).embedding = undefined;
        return ret;
      },
    },
  }
);

knowledgeChunkSchema.index({ documentId: 1, chunkIndex: 1 }, { unique: true });
knowledgeChunkSchema.index({ category: 1, verificationStatus: 1 });
knowledgeChunkSchema.index({ sectorName: 1, nsqfLevel: 1 });
knowledgeChunkSchema.index({ content: "text", sourceTitle: "text" });

export const KnowledgeChunk =
  mongoose.models.KnowledgeChunk ??
  mongoose.model<IKnowledgeChunk>("KnowledgeChunk", knowledgeChunkSchema);
