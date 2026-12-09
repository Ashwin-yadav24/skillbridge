import mongoose, { Document, Schema, Types } from "mongoose";

/**
 * SkillBridge AI — StudentSkillProgress Model (Phase 10)
 *
 * Tracks student-reported skill development separately from resume-extracted
 * skills and verified qualifications.
 */

export type SkillProficiencyLevel = "Beginner" | "Intermediate" | "Advanced";
export type SkillLearningStatus =
  | "Not Started"
  | "Learning"
  | "Practiced"
  | "Completed";

export interface IStudentSkillProgress extends Document {
  userId: string;
  skillId?: Types.ObjectId;
  skillName: string;
  normalizedSkillName: string;
  occupationId?: Types.ObjectId;
  proficiencyLevel: SkillProficiencyLevel;
  previousProficiencyLevel?: SkillProficiencyLevel;
  learningStatus: SkillLearningStatus;
  evidenceReferences: string[];
  verificationStatus: "student_reported" | "verified";
  createdAt: Date;
  updatedAt: Date;
}

const studentSkillProgressSchema = new Schema<IStudentSkillProgress>(
  {
    userId: { type: String, required: true },
    skillId: { type: Schema.Types.ObjectId, ref: "Skill" },
    skillName: { type: String, required: true, trim: true, maxlength: 200 },
    normalizedSkillName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    occupationId: { type: Schema.Types.ObjectId, ref: "Occupation", default: null },
    proficiencyLevel: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced"],
      default: "Beginner",
    },
    previousProficiencyLevel: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced"],
    },
    learningStatus: {
      type: String,
      enum: ["Not Started", "Learning", "Practiced", "Completed"],
      default: "Learning",
    },
    evidenceReferences: { type: [String], default: [] },
    // Manual student updates are NEVER automatically treated as verified qualifications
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

studentSkillProgressSchema.index(
  { userId: 1, normalizedSkillName: 1, occupationId: 1 },
  { unique: true }
);
studentSkillProgressSchema.index({ userId: 1, updatedAt: -1 });

export const StudentSkillProgress =
  mongoose.models.StudentSkillProgress ??
  mongoose.model<IStudentSkillProgress>(
    "StudentSkillProgress",
    studentSkillProgressSchema
  );
