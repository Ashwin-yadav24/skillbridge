import mongoose, { Document, Schema, Types } from "mongoose";

/**
 * SkillBridge AI — CourseSkill Model
 *
 * Maps a Course to the Skills it teaches, with learning outcomes and coverage level.
 */

export type CoverageLevel = "introductory" | "intermediate" | "comprehensive";

export interface ICourseSkill extends Document {
  courseId: Types.ObjectId;
  skillId: Types.ObjectId;
  learningOutcome?: string;
  coverageLevel: CoverageLevel;
  sourceReference?: string;
  createdAt: Date;
  updatedAt: Date;
}

const courseSkillSchema = new Schema<ICourseSkill>(
  {
    courseId: {
      type: Schema.Types.ObjectId,
      ref: "Course",
      required: [true, "Course ID is required"],
    },
    skillId: {
      type: Schema.Types.ObjectId,
      ref: "Skill",
      required: [true, "Skill ID is required"],
    },
    learningOutcome: { type: String, trim: true, maxlength: 500 },
    coverageLevel: {
      type: String,
      enum: ["introductory", "intermediate", "comprehensive"],
      default: "intermediate",
    },
    sourceReference: { type: String, trim: true, maxlength: 300 },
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

courseSkillSchema.index({ courseId: 1, skillId: 1 }, { unique: true });
courseSkillSchema.index({ skillId: 1 });

export const CourseSkill =
  mongoose.models.CourseSkill ??
  mongoose.model<ICourseSkill>("CourseSkill", courseSkillSchema);
