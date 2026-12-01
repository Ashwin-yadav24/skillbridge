import mongoose, { Document, Schema, Types } from "mongoose";

/**
 * SkillBridge AI — KnowledgeDocument Model (Phase 9)
 *
 * Tracks approved documents and synced database entities indexed into the
 * shared knowledge base. Never stores private student resumes.
 */

export type KnowledgeCategory =
  | "occupation"
  | "skill"
  | "course"
  | "centre"
  | "qualification"
  | "pmkvy_guide"
  | "document";

export type IngestionStatus = "pending" | "indexed" | "failed";

export interface IKnowledgeDocument extends Document {
  title: string;
  sourceUrl?: string;
  officialIdentifier?: string;
  category: KnowledgeCategory;
  verificationStatus: "demo" | "imported" | "verified" | "pending";
  contentHash: string;
  fileType: "pdf" | "docx" | "csv" | "text" | "db_sync";
  chunkCount: number;
  ingestionStatus: IngestionStatus;
  ingestionError?: string;
  referenceId?: Types.ObjectId;
  referenceModel?: "Occupation" | "Course" | "Skill" | "TrainingCentre";
  lastUpdatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const knowledgeDocumentSchema = new Schema<IKnowledgeDocument>(
  {
    title: { type: String, required: true, trim: true, maxlength: 300 },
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
    contentHash: { type: String, required: true, unique: true },
    fileType: {
      type: String,
      enum: ["pdf", "docx", "csv", "text", "db_sync"],
      default: "text",
    },
    chunkCount: { type: Number, default: 0, min: 0 },
    ingestionStatus: {
      type: String,
      enum: ["pending", "indexed", "failed"],
      default: "pending",
    },
    ingestionError: { type: String },
    referenceId: { type: Schema.Types.ObjectId },
    referenceModel: {
      type: String,
      enum: ["Occupation", "Course", "Skill", "TrainingCentre"],
    },
    lastUpdatedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        (ret as Record<string, unknown>).__v = undefined;
        return ret;
      },
    },
  }
);

knowledgeDocumentSchema.index({ category: 1, verificationStatus: 1 });
knowledgeDocumentSchema.index({ referenceId: 1 });

export const KnowledgeDocument =
  mongoose.models.KnowledgeDocument ??
  mongoose.model<IKnowledgeDocument>(
    "KnowledgeDocument",
    knowledgeDocumentSchema
  );
