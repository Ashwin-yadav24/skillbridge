import mongoose, { Document, Schema, Types } from "mongoose";

/**
 * SkillBridge AI — CourseProgress Model (Phase 10)
 *
 * Tracks student-reported course enrolment & completion separately from
 * official PMKVY/NSDC certification.
 */

export type CourseProgressStatus = "saved" | "in_progress" | "completed";

export interface ICourseProgress extends Document {
  userId: string;
  courseId: Types.ObjectId;
  status: CourseProgressStatus;
  progressPercentage: number;
  startedAt?: Date;
  completedAt?: Date;
  completionEvidence?: {
    note?: string;
    certificateUrl?: string;
  };
  verificationStatus: "student_reported" | "verified";
  createdAt: Date;
  updatedAt: Date;
}

const courseProgressSchema = new Schema<ICourseProgress>(
  {
    userId: { type: String, required: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    status: {
      type: String,
      enum: ["saved", "in_progress", "completed"],
      default: "saved",
    },
    progressPercentage: { type: Number, min: 0, max: 100, default: 0 },
    startedAt: { type: Date },
    completedAt: { type: Date },
    completionEvidence: {
      type: new Schema(
        {
          note: { type: String, trim: true, maxlength: 500 },
          certificateUrl: { type: String, trim: true, maxlength: 500 },
        },
        { _id: false }
      ),
    },
    // Student-reported completion is NEVER automatically official PMKVY certification
    verificationStatus: {
      type: String,
      enum: ["student_reported", "verified"],
      default: "student_reported",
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

courseProgressSchema.index({ userId: 1, courseId: 1 }, { unique: true });
courseProgressSchema.index({ userId: 1, updatedAt: -1 });

export const CourseProgress =
  mongoose.models.CourseProgress ??
  mongoose.model<ICourseProgress>("CourseProgress", courseProgressSchema);
