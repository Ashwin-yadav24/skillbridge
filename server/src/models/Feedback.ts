import mongoose, { Document, Schema } from "mongoose";

export type FeedbackEmailStatus = "pending" | "sent" | "failed";

export interface IFeedback extends Document {
  userId?: string | null;
  name: string;
  email: string;
  category: string;
  rating: number;
  message: string;
  emailStatus: FeedbackEmailStatus;
  resendMessageId?: string;
  emailError?: string;
  submittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const FeedbackSchema = new Schema<IFeedback>(
  {
    userId: { type: String, default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    emailStatus: {
      type: String,
      enum: ["pending", "sent", "failed"],
      default: "pending",
      index: true,
    },
    resendMessageId: { type: String, default: undefined },
    emailError: { type: String, default: undefined },
    submittedAt: { type: Date, default: () => new Date(), index: true },
  },
  { timestamps: true }
);

export const Feedback =
  mongoose.models.Feedback || mongoose.model<IFeedback>("Feedback", FeedbackSchema);
