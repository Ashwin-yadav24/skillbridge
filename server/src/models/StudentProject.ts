import mongoose, { Document, Schema } from "mongoose";

/**
 * SkillBridge AI — StudentProject Model (Phase 10)
 */

export type StudentProjectStatus = "planned" | "in_progress" | "completed";

export interface IStudentProject extends Document {
  userId: string;
  title: string;
  description?: string;
  technologies: string[];
  relatedSkills: string[];
  githubUrl?: string;
  liveUrl?: string;
  status: StudentProjectStatus;
  startDate?: Date;
  completionDate?: Date;
  evidence?: string;
  createdAt: Date;
  updatedAt: Date;
}

const studentProjectSchema = new Schema<IStudentProject>(
  {
    userId: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000 },
    technologies: { type: [String], default: [] },
    relatedSkills: { type: [String], default: [] },
    githubUrl: { type: String, trim: true, maxlength: 500 },
    liveUrl: { type: String, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ["planned", "in_progress", "completed"],
      default: "in_progress",
    },
    startDate: { type: Date },
    completionDate: { type: Date },
    evidence: { type: String, trim: true, maxlength: 1000 },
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

studentProjectSchema.index({ userId: 1, updatedAt: -1 });

export const StudentProject =
  mongoose.models.StudentProject ??
  mongoose.model<IStudentProject>("StudentProject", studentProjectSchema);
