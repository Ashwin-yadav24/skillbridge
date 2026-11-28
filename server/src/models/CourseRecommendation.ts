import mongoose, { Document, Schema, Types } from "mongoose";

/**
 * SkillBridge AI — CourseRecommendation Model
 *
 * Stores deterministic skill-to-course recommendations generated from a
 * student's SkillGapAnalysis.
 */

export interface IRecommendedCourseItem {
  courseId: Types.ObjectId;
  courseName: string;
  slug: string;
  sectorName: string;
  nsqfLevel?: number;
  duration?: number;
  durationUnit?: string;
  verificationStatus: string;
  pmkvyAssociated: boolean;
  relevanceScore: number;
  coveredMissingSkills: string[];
  coveredPartialSkills: string[];
  explanation: string;
}

export interface ICourseRecommendation extends Document {
  userId: string;
  analysisId: Types.ObjectId;
  occupationId: Types.ObjectId;
  occupationTitle: string;
  missingSkills: string[];
  partialSkills: string[];
  recommendedCourses: IRecommendedCourseItem[];
  recommendationMethod: string;
  generatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const recommendedCourseItemSchema = new Schema<IRecommendedCourseItem>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    courseName: { type: String, required: true },
    slug: { type: String, required: true },
    sectorName: { type: String, default: "Unknown" },
    nsqfLevel: { type: Number },
    duration: { type: Number },
    durationUnit: { type: String },
    verificationStatus: { type: String, default: "pending" },
    pmkvyAssociated: { type: Boolean, default: false },
    relevanceScore: { type: Number, required: true, min: 0, max: 100 },
    coveredMissingSkills: { type: [String], default: [] },
    coveredPartialSkills: { type: [String], default: [] },
    explanation: { type: String, required: true },
  },
  { _id: false }
);

const courseRecommendationSchema = new Schema<ICourseRecommendation>(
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
    missingSkills: { type: [String], default: [] },
    partialSkills: { type: [String], default: [] },
    recommendedCourses: { type: [recommendedCourseItemSchema], default: [] },
    recommendationMethod: {
      type: String,
      default: "deterministic-skill-coverage-v1",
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

courseRecommendationSchema.index({ userId: 1, generatedAt: -1 });
courseRecommendationSchema.index({ analysisId: 1 });

export const CourseRecommendation =
  mongoose.models.CourseRecommendation ??
  mongoose.model<ICourseRecommendation>(
    "CourseRecommendation",
    courseRecommendationSchema
  );
