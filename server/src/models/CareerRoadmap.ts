import mongoose, { Document, Schema, Types } from "mongoose";

/**
 * SkillBridge AI — CareerRoadmap & RoadmapStage Model (Phase 8)
 */

export type StageCompletionStatus = "pending" | "in_progress" | "completed";
export type RoadmapStatus = "active" | "completed" | "archived";

export interface IPracticalTask {
  title: string;
  completed: boolean;
}

export interface IRoadmapCourseRef {
  courseId: Types.ObjectId;
  courseName: string;
  verificationStatus: string;
}

export interface IRoadmapStage {
  _id: Types.ObjectId;
  stageNumber: number;
  title: string;
  description: string;
  skills: string[];
  recommendedCourses: IRoadmapCourseRef[];
  practicalTasks: IPracticalTask[];
  milestones: string[];
  estimatedDuration: string;
  completionStatus: StageCompletionStatus;
}

export interface ICareerRoadmap extends Document {
  userId: string;
  analysisId: Types.ObjectId;
  occupationId: Types.ObjectId;
  occupationTitle: string;
  careerGoal: string;
  currentMatchScore: number;
  stages: IRoadmapStage[];
  estimatedDuration: string;
  durationDisclaimer: string;
  completionCriteria: string;
  status: RoadmapStatus;
  generatedBy: "gemini+deterministic" | "deterministic-fallback";
  createdAt: Date;
  updatedAt: Date;
}

const practicalTaskSchema = new Schema<IPracticalTask>(
  {
    title: { type: String, required: true, trim: true },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const roadmapCourseRefSchema = new Schema<IRoadmapCourseRef>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    courseName: { type: String, required: true },
    verificationStatus: { type: String, default: "pending" },
  },
  { _id: false }
);

const roadmapStageSchema = new Schema<IRoadmapStage>({
  stageNumber: { type: Number, required: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  skills: { type: [String], default: [] },
  recommendedCourses: { type: [roadmapCourseRefSchema], default: [] },
  practicalTasks: { type: [practicalTaskSchema], default: [] },
  milestones: { type: [String], default: [] },
  estimatedDuration: { type: String, required: true },
  completionStatus: {
    type: String,
    enum: ["pending", "in_progress", "completed"],
    default: "pending",
  },
});

const careerRoadmapSchema = new Schema<ICareerRoadmap>(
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
    careerGoal: { type: String, required: true, trim: true, maxlength: 300 },
    currentMatchScore: { type: Number, required: true, min: 0, max: 100 },
    stages: { type: [roadmapStageSchema], default: [] },
    estimatedDuration: { type: String, required: true },
    durationDisclaimer: {
      type: String,
      default:
        "Estimated learning durations are project estimates for planning only, not official PMKVY or NSDC training timelines.",
    },
    completionCriteria: { type: String, required: true },
    status: {
      type: String,
      enum: ["active", "completed", "archived"],
      default: "active",
    },
    generatedBy: {
      type: String,
      enum: ["gemini+deterministic", "deterministic-fallback"],
      default: "gemini+deterministic",
    },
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

careerRoadmapSchema.index({ userId: 1, createdAt: -1 });
careerRoadmapSchema.index({ analysisId: 1 });

export const CareerRoadmap =
  mongoose.models.CareerRoadmap ??
  mongoose.model<ICareerRoadmap>("CareerRoadmap", careerRoadmapSchema);

