import mongoose, { Document, Schema, Types } from "mongoose";
import type { MatchStatus } from "../config/scoringConfig";

/**
 * SkillBridge AI — SkillGapAnalysis Model
 *
 * Stores deterministic skill-gap analysis results for an authenticated student.
 * Preserves full snapshots of competency results and occupation metadata so
 * historical reports remain accurate even if the occupation catalogue changes.
 */

export type MatchingMethod = "exact" | "synonym" | "partial_token" | "none";

export interface ICompetencyResult {
  skillId: Types.ObjectId;
  skillName: string;
  skillCategory: string;
  requiredCompetency: string;
  importanceWeight: number;
  mandatory: boolean;
  proficiencyExpectation: string;
  matchStatus: MatchStatus;
  matchValue: number;
  matchedResumeSkill: string | null;
  resumeEvidence: string | null;
  matchingMethod: MatchingMethod;
  explanation: string;
}

export interface IConfirmedSkillSnapshot {
  name: string;
  category: string;
  evidence: string;
}

export interface IOccupationSnapshot {
  title: string;
  slug: string;
  sectorName: string;
  qpCode?: string;
  qualificationCode?: string;
  qualificationTitle?: string;
  nsqfLevel?: number;
  verificationStatus: string;
  sourceName?: string;
}

export interface IResumeSnapshot {
  originalFileName: string;
  fileType: string;
}

export interface ISkillGapAnalysis extends Document {
  userId: string;
  resumeId: Types.ObjectId;
  occupationId: Types.ObjectId;
  analysisStatus: "completed" | "failed";
  overallMatchScore: number;
  totalCompetencies: number;
  matchedCount: number;
  partialCount: number;
  missingCount: number;
  totalWeight: number;
  weightedScoreSum: number;
  competencyResults: ICompetencyResult[];
  confirmedSkillsSnapshot: IConfirmedSkillSnapshot[];
  occupationSnapshot: IOccupationSnapshot;
  resumeSnapshot: IResumeSnapshot;
  scoringMethod: string;
  scoringExplanation: string;
  analyzedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const competencyResultSchema = new Schema<ICompetencyResult>(
  {
    skillId: { type: Schema.Types.ObjectId, ref: "Skill", required: true },
    skillName: { type: String, required: true, trim: true },
    skillCategory: { type: String, default: "General", trim: true },
    requiredCompetency: { type: String, default: "", trim: true },
    importanceWeight: { type: Number, required: true, min: 0 },
    mandatory: { type: Boolean, default: false },
    proficiencyExpectation: { type: String, default: "intermediate" },
    matchStatus: {
      type: String,
      enum: ["MATCHED", "PARTIAL", "MISSING"],
      required: true,
    },
    matchValue: { type: Number, required: true, min: 0, max: 1 },
    matchedResumeSkill: { type: String, default: null },
    resumeEvidence: { type: String, default: null },
    matchingMethod: {
      type: String,
      enum: ["exact", "synonym", "partial_token", "none"],
      required: true,
    },
    explanation: { type: String, required: true },
  },
  { _id: false }
);

const confirmedSkillSnapshotSchema = new Schema<IConfirmedSkillSnapshot>(
  {
    name: { type: String, required: true },
    category: { type: String, default: "General" },
    evidence: { type: String, default: "" },
  },
  { _id: false }
);

const occupationSnapshotSchema = new Schema<IOccupationSnapshot>(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true },
    sectorName: { type: String, default: "Unknown" },
    qpCode: { type: String },
    qualificationCode: { type: String },
    qualificationTitle: { type: String },
    nsqfLevel: { type: Number },
    verificationStatus: { type: String, default: "pending" },
    sourceName: { type: String },
  },
  { _id: false }
);

const resumeSnapshotSchema = new Schema<IResumeSnapshot>(
  {
    originalFileName: { type: String, required: true },
    fileType: { type: String, required: true },
  },
  { _id: false }
);

const skillGapAnalysisSchema = new Schema<ISkillGapAnalysis>(
  {
    userId: {
      type: String,
      required: [true, "User ID is required"],
      index: true,
    },
    resumeId: {
      type: Schema.Types.ObjectId,
      ref: "Resume",
      required: [true, "Resume ID is required"],
    },
    occupationId: {
      type: Schema.Types.ObjectId,
      ref: "Occupation",
      required: [true, "Occupation ID is required"],
    },
    analysisStatus: {
      type: String,
      enum: ["completed", "failed"],
      default: "completed",
    },
    overallMatchScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    totalCompetencies: { type: Number, required: true, min: 0 },
    matchedCount: { type: Number, required: true, min: 0 },
    partialCount: { type: Number, required: true, min: 0 },
    missingCount: { type: Number, required: true, min: 0 },
    totalWeight: { type: Number, required: true, min: 0 },
    weightedScoreSum: { type: Number, required: true, min: 0 },
    competencyResults: { type: [competencyResultSchema], default: [] },
    confirmedSkillsSnapshot: { type: [confirmedSkillSnapshotSchema], default: [] },
    occupationSnapshot: { type: occupationSnapshotSchema, required: true },
    resumeSnapshot: { type: resumeSnapshotSchema, required: true },
    scoringMethod: { type: String, required: true },
    scoringExplanation: { type: String, required: true },
    analyzedAt: { type: Date, default: Date.now },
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

skillGapAnalysisSchema.index({ userId: 1, analyzedAt: -1 });
skillGapAnalysisSchema.index({ userId: 1, occupationId: 1 });
skillGapAnalysisSchema.index({ resumeId: 1 });

export const SkillGapAnalysis =
  mongoose.models.SkillGapAnalysis ??
  mongoose.model<ISkillGapAnalysis>("SkillGapAnalysis", skillGapAnalysisSchema);
