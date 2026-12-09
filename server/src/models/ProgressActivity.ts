import mongoose, { Document, Schema } from "mongoose";

/**
 * SkillBridge AI — ProgressActivity Model (Phase 10)
 */

export type ProgressActivityType =
  | "skill_update"
  | "course_progress"
  | "project_update"
  | "roadmap_stage"
  | "reassessment";

export interface IProgressActivity extends Document {
  userId: string;
  activityType: ProgressActivityType;
  title: string;
  description?: string;
  relatedResource?: {
    kind: string;
    id: string;
  };
  createdAt: Date;
}

const progressActivitySchema = new Schema<IProgressActivity>(
  {
    userId: { type: String, required: true },
    activityType: {
      type: String,
      enum: [
        "skill_update",
        "course_progress",
        "project_update",
        "roadmap_stage",
        "reassessment",
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 240 },
    description: { type: String, trim: true, maxlength: 600 },
    relatedResource: {
      type: new Schema(
        {
          kind: { type: String, required: true },
          id: { type: String, required: true },
        },
        { _id: false }
      ),
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        (ret as Record<string, unknown>).__v = undefined;
        return ret;
      },
    },
  }
);

progressActivitySchema.index({ userId: 1, createdAt: -1 });

export const ProgressActivity =
  mongoose.models.ProgressActivity ??
  mongoose.model<IProgressActivity>("ProgressActivity", progressActivitySchema);
