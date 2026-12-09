import mongoose, { Document, Schema } from "mongoose";

export type EnrolmentStatus = "open" | "closed" | "upcoming" | "unknown";
export type OpportunitySourceType = "direct_opportunity" | "portal_discovery";
export type OpportunityVerificationStatus =
  | "verified"
  | "pending"
  | "expired"
  | "unverified";

export interface IOpportunity extends Document {
  title: string;
  slug: string;
  description?: string;
  occupationId?: mongoose.Types.ObjectId;
  occupationTitle?: string;
  sector: string;
  qualificationId?: string;
  requiredSkills: string[];
  nsqfLevel?: number;
  duration?: string;
  eligibility?: string;
  enrolmentStatus: EnrolmentStatus;
  applicationDeadline?: Date;
  trainingProvider?: string;
  officialSource: string;
  officialUrl: string;
  sourceType: OpportunitySourceType;
  pmkvyAssociated: boolean;
  verificationStatus: OpportunityVerificationStatus;
  lastVerifiedAt: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const opportunitySchema = new Schema<IOpportunity>(
  {
    title: {
      type: String,
      required: [true, "Opportunity title is required"],
      trim: true,
      maxlength: [240, "Title cannot exceed 240 characters"],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: { type: String, trim: true },
    occupationId: { type: Schema.Types.ObjectId, ref: "Occupation", index: true },
    occupationTitle: { type: String, trim: true },
    sector: { type: String, required: true, trim: true, index: true },
    qualificationId: { type: String, trim: true, index: true },
    requiredSkills: { type: [String], default: [] },
    nsqfLevel: { type: Number, min: 1, max: 10 },
    duration: { type: String, trim: true },
    eligibility: { type: String, trim: true },
    enrolmentStatus: {
      type: String,
      enum: ["open", "closed", "upcoming", "unknown"],
      default: "unknown",
      index: true,
    },
    applicationDeadline: { type: Date },
    trainingProvider: { type: String, trim: true },
    officialSource: { type: String, required: true, trim: true },
    officialUrl: { type: String, required: true, trim: true },
    sourceType: {
      type: String,
      enum: ["direct_opportunity", "portal_discovery"],
      default: "portal_discovery",
    },
    pmkvyAssociated: { type: Boolean, default: false, index: true },
    verificationStatus: {
      type: String,
      enum: ["verified", "pending", "expired", "unverified"],
      default: "pending",
      index: true,
    },
    lastVerifiedAt: { type: Date, default: () => new Date() },
    isActive: { type: Boolean, default: true, index: true },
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

opportunitySchema.index({ title: "text", description: "text", sector: "text", requiredSkills: "text" });

export const Opportunity =
  mongoose.models.Opportunity ??
  mongoose.model<IOpportunity>("Opportunity", opportunitySchema);
