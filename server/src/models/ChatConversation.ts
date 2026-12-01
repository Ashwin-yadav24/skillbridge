import mongoose, { Document, Schema } from "mongoose";

/**
 * SkillBridge AI — ChatConversation Model (Phase 9)
 *
 * Stores conversational AI Career Assistant history per authenticated student.
 */

export interface ISourceReference {
  title: string;
  url?: string;
  category: string;
  verificationStatus: string;
  referenceId?: string;
}

export interface IChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  sourceReferences: ISourceReference[];
  metadata?: {
    retrievalMethod?: string;
    chunksUsed?: number;
    grounded?: boolean;
    aiStatus?: "generated" | "fallback" | "insufficient_evidence";
  };
}

export interface IChatConversation extends Document {
  userId: string;
  title: string;
  messages: IChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const sourceReferenceSchema = new Schema<ISourceReference>(
  {
    title: { type: String, required: true },
    url: { type: String },
    category: { type: String, required: true },
    verificationStatus: { type: String, default: "pending" },
    referenceId: { type: String },
  },
  { _id: false }
);

const chatMessageSchema = new Schema<IChatMessage>(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true, maxlength: 8000 },
    timestamp: { type: Date, default: Date.now },
    sourceReferences: { type: [sourceReferenceSchema], default: [] },
    metadata: {
      type: new Schema(
        {
          retrievalMethod: { type: String },
          chunksUsed: { type: Number },
          grounded: { type: Boolean },
          aiStatus: {
            type: String,
            enum: ["generated", "fallback", "insufficient_evidence"],
          },
        },
        { _id: false }
      ),
    },
  },
  { _id: false }
);

const chatConversationSchema = new Schema<IChatConversation>(
  {
    userId: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    messages: { type: [chatMessageSchema], default: [] },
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

chatConversationSchema.index({ userId: 1, updatedAt: -1 });

export const ChatConversation =
  mongoose.models.ChatConversation ??
  mongoose.model<IChatConversation>("ChatConversation", chatConversationSchema);
