import mongoose, { Document, Schema } from "mongoose";

/**
 * SkillBridge AI — In-App Notification Model (Phase 10)
 */

export type NotificationType =
  | "roadmap_milestone"
  | "learning_task"
  | "course_reminder"
  | "skill_gap_result"
  | "recommendation";

export interface INotification extends Document {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  dedupeKey: string;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: String, required: true },
    type: {
      type: String,
      enum: [
        "roadmap_milestone",
        "learning_task",
        "course_reminder",
        "skill_gap_result",
        "recommendation",
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, trim: true, maxlength: 600 },
    link: { type: String, trim: true },
    dedupeKey: { type: String, required: true },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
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

notificationSchema.index({ userId: 1, dedupeKey: 1 }, { unique: true });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const Notification =
  mongoose.models.Notification ??
  mongoose.model<INotification>("Notification", notificationSchema);
