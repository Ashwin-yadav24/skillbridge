import mongoose, { Document, Schema, Types } from "mongoose";
import type { VerificationStatus } from "./Skill";
import type { ExternalPortalType } from "../config/officialPortals";

/**
 * SkillBridge AI — Course Model
 *
 * Represents a training course / programme (e.g., PMKVY, NSDC, or demo).
 * Preserves source provenance and clearly distinguishes demo vs verified records.
 */

export interface ICourseSchemeAssociation {
  schemeName: string;
  schemeCode?: string;
  evidenceUrl?: string;
  verified: boolean;
}

export interface ICourseProviderInfo {
  name: string;
  website?: string;
  accreditationId?: string;
}

export interface ICourseSourceInfo {
  name: string;
  url?: string;
  identifier?: string;
  importedAt?: Date;
  lastSyncedAt?: Date;
  verifiedAt?: Date;
}

export interface ICourse extends Document {
  courseName: string;
  slug: string;
  description?: string;
  courseCode?: string;
  qualificationCode?: string;
  qpCode?: string;
  sector: Types.ObjectId;
  nsqfLevel?: number;
  duration?: number;
  durationUnit: "hours" | "days" | "weeks" | "months";
  learningOutcomes: string[];
  skillsCovered: string[];
  eligibility?: string;
  certificationInformation?: string;
  schemeAssociations: ICourseSchemeAssociation[];
  providerInformation: ICourseProviderInfo;
  sourceInformation: ICourseSourceInfo;
  verificationStatus: VerificationStatus;
  externalPortalName?: string;
  externalPortalUrl?: string;
  externalPortalType?: ExternalPortalType;
  externalSearchUrl?: string;
  externalLinkVerified: boolean;
  externalLinkLastVerifiedAt?: Date;
  lastVerifiedAt?: Date;
  lastUpdatedAt: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const schemeAssociationSchema = new Schema<ICourseSchemeAssociation>(
  {
    schemeName: { type: String, required: true, trim: true },
    schemeCode: { type: String, trim: true },
    evidenceUrl: { type: String, trim: true },
    verified: { type: Boolean, default: false },
  },
  { _id: false }
);

const providerInfoSchema = new Schema<ICourseProviderInfo>(
  {
    name: { type: String, required: true, trim: true },
    website: { type: String, trim: true },
    accreditationId: { type: String, trim: true },
  },
  { _id: false }
);

const sourceInfoSchema = new Schema<ICourseSourceInfo>(
  {
    name: { type: String, required: true, trim: true },
    url: { type: String, trim: true },
    identifier: { type: String, trim: true },
    importedAt: { type: Date },
    lastSyncedAt: { type: Date },
    verifiedAt: { type: Date },
  },
  { _id: false }
);

const courseSchema = new Schema<ICourse>(
  {
    courseName: {
      type: String,
      required: [true, "Course name is required"],
      trim: true,
      maxlength: [240, "Course name cannot exceed 240 characters"],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [3000, "Description cannot exceed 3000 characters"],
    },
    courseCode: { type: String, trim: true },
    qualificationCode: { type: String, trim: true },
    qpCode: { type: String, trim: true },
    sector: {
      type: Schema.Types.ObjectId,
      ref: "Sector",
      required: [true, "Sector is required"],
    },
    nsqfLevel: {
      type: Number,
      min: [1, "NSQF level must be between 1 and 10"],
      max: [10, "NSQF level must be between 1 and 10"],
    },
    duration: { type: Number, min: 0 },
    durationUnit: {
      type: String,
      enum: ["hours", "days", "weeks", "months"],
      default: "hours",
    },
    learningOutcomes: { type: [String], default: [] },
    skillsCovered: { type: [String], default: [] },
    eligibility: { type: String, trim: true, maxlength: 1000 },
    certificationInformation: { type: String, trim: true, maxlength: 1000 },
    schemeAssociations: { type: [schemeAssociationSchema], default: [] },
    providerInformation: {
      type: providerInfoSchema,
      default: () => ({ name: "Not specified" }),
    },
    sourceInformation: { type: sourceInfoSchema, required: true },
    verificationStatus: {
      type: String,
      enum: ["demo", "imported", "verified", "pending"],
      default: "pending",
    },
    externalPortalName: { type: String, trim: true, maxlength: 200 },
    externalPortalUrl: { type: String, trim: true, maxlength: 500 },
    externalPortalType: {
      type: String,
      enum: ["SIDH", "NQR", "NSDC", "OTHER"],
    },
    externalSearchUrl: { type: String, trim: true, maxlength: 500 },
    externalLinkVerified: { type: Boolean, default: false },
    externalLinkLastVerifiedAt: { type: Date },
    lastVerifiedAt: { type: Date },
    lastUpdatedAt: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true },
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

courseSchema.index({ courseCode: 1 }, { sparse: true });
courseSchema.index({ qpCode: 1 }, { sparse: true });
courseSchema.index({ sector: 1 });
courseSchema.index({ nsqfLevel: 1 });
courseSchema.index({ verificationStatus: 1 });
courseSchema.index({ isActive: 1 });
courseSchema.index({ courseName: "text", description: "text" });

export const Course =
  mongoose.models.Course ?? mongoose.model<ICourse>("Course", courseSchema);
