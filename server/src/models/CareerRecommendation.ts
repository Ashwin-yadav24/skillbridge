import mongoose, { Document, Schema, Types } from "mongoose";

/**
 * SkillBridge AI — CareerRecommendation Model (Phase 8)
 *
 * Stores deterministic + AI-explained career & course recommendations
 * tied to a student's SkillGapAnalysis.
 */

export interface ICareerRecommendedCourse {
  courseId: Types.ObjectId;
  courseName: string;
  slug: string;
  sectorName: string;
  verificationStatus: string;
  sourceName: string;
  pmkvyAssociated: boolean;
  recommendationScore: number;
  skillsCovered: string[];
  skillsNotCovered: string[];
  reason: string;
  centreReferences: Array<{
    centreId: Types.ObjectId;
    centreName: string;
    city: string;
    state: string;
  }>;
}

export interface ICareerRecommendation extends Document {
  userId: string;
  analysisId: Types.ObjectId;
  occupationId: Types.ObjectId;
  occupationTitle: string;
  recommendedCourses: ICareerRecommendedCourse[];
  recommendedSkills: string[];
  recommendationReasons: string[];
  aiGuidanceSummary?: string;
  aiExplanationStatus: "generated" | "fallback";
  recommendationScore: number;
  scoringMethod: string;
  generatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const centreRefSchema = new Schema(
  {
    centreId: { type: Schema.Types.ObjectId, ref: "TrainingCentre", required: true },
    centreName: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
  },
  { _id: false }
);

const recommendedCourseSchema = new Schema<ICareerRecommendedCourse>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    courseName: { type: String, required: true },
    slug: { type: String, required: true },
    sectorName: { type: String, default: "Unknown" },
    verificationStatus: { type: String, default: "pending" },
    sourceName: { type: String, default: "Not specified" },
    pmkvyAssociated: { type: Boolean, default: false },
    recommendationScore: { type: Number, required: true, min: 0, max: 100 },
    skillsCovered: { type: [String], default: [] },
    skillsNotCovered: { type: [String], default: [] },
    reason: { type: String, required: true },
    centreReferences: { type: [centreRefSchema], default: [] },
  },
  { _id: false }
);

const careerRecommendationSchema = new Schema<ICareerRecommendation>(
  {
    userId: { type: String, required: true },
    analysisId: {
      type: Schema.Types.ObjectId,
      ref: "SkillGapAnalysis",
      required: true,
    },
    occupationId: {
      type: Schema.Types.ObjectId,
      ref: "Occupation",
      required: true,
    },
    occupationTitle: { type: String, required: true },
    recommendedCourses: { type: [recommendedCourseSchema], default: [] },
    recommendedSkills: { type: [String], default: [] },
    recommendationReasons: { type: [String], default: [] },
    aiGuidanceSummary: { type: String },
    aiExplanationStatus: {
      type: String,
      enum: ["generated", "fallback"],
      default: "generated",
    },
    recommendationScore: { type: Number, required: true, min: 0, max: 100 },
    scoringMethod: {
      type: String,
      default: "configurable-career-rec-v1",
    },
    generatedAt: { type: Date, default: Date.now },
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

careerRecommendationSchema.index({ userId: 1, generatedAt: -1 });
careerRecommendationSchema.index({ analysisId: 1 });

export const CareerRecommendation =
  mongoose.models.CareerRecommendation ??
  mongoose.model<ICareerRecommendation>(
    "CareerRecommendation",
    careerRecommendationSchema
  );

