import mongoose, { Document, Schema, Types } from "mongoose";
import type { VerificationStatus } from "./Skill";

/**
 * SkillBridge AI — TrainingCentre Model
 *
 * Represents a training centre (e.g., PMKVY-affiliated or demo).
 * Never fabricates addresses, coordinates, or live seat/batch availability.
 */

export interface ICentreContactInfo {
  phone?: string;
  email?: string;
  website?: string;
  verified: boolean;
}

export interface ICentreSourceInfo {
  name: string;
  url?: string;
  identifier?: string;
  importedAt?: Date;
  lastSyncedAt?: Date;
  verifiedAt?: Date;
}

export interface ITrainingCentre extends Document {
  centreName: string;
  centreCode?: string;
  description?: string;
  address?: string;
  city: string;
  district?: string;
  state: string;
  pinCode?: string;
  latitude?: number;
  longitude?: number;
  location?: {
    type: "Point";
    coordinates: [number, number]; // [longitude, latitude]
  };
  contactInformation: ICentreContactInfo;
  affiliatedSchemes: Array<{
    schemeName: string;
    schemeCode?: string;
    verified: boolean;
  }>;
  availableCourses: Types.ObjectId[];
  availabilityStatus: "unknown" | "verified_open" | "verified_closed" | "demo";
  sourceInformation: ICentreSourceInfo;
  verificationStatus: VerificationStatus;
  lastVerifiedAt?: Date;
  lastUpdatedAt: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const trainingCentreSchema = new Schema<ITrainingCentre>(
  {
    centreName: {
      type: String,
      required: [true, "Centre name is required"],
      trim: true,
      maxlength: [240, "Centre name cannot exceed 240 characters"],
    },
    centreCode: { type: String, trim: true },
    description: { type: String, trim: true, maxlength: 2000 },
    address: { type: String, trim: true, maxlength: 500 },
    city: { type: String, required: [true, "City is required"], trim: true },
    district: { type: String, trim: true },
    state: { type: String, required: [true, "State is required"], trim: true },
    pinCode: { type: String, trim: true },
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
    location: {
      type: {
        type: String,
        enum: ["Point"],
      },
      coordinates: {
        type: [Number],
      },
    },
    contactInformation: {
      type: new Schema(
        {
          phone: { type: String, trim: true },
          email: { type: String, trim: true },
          website: { type: String, trim: true },
          verified: { type: Boolean, default: false },
        },
        { _id: false }
      ),
      default: () => ({ verified: false }),
    },
    affiliatedSchemes: {
      type: [
        new Schema(
          {
            schemeName: { type: String, required: true, trim: true },
            schemeCode: { type: String, trim: true },
            verified: { type: Boolean, default: false },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    availableCourses: {
      type: [{ type: Schema.Types.ObjectId, ref: "Course" }],
      default: [],
    },
    availabilityStatus: {
      type: String,
      enum: ["unknown", "verified_open", "verified_closed", "demo"],
      default: "unknown",
    },
    sourceInformation: {
      type: new Schema(
        {
          name: { type: String, required: true, trim: true },
          url: { type: String, trim: true },
          identifier: { type: String, trim: true },
          importedAt: { type: Date },
          lastSyncedAt: { type: Date },
          verifiedAt: { type: Date },
        },
        { _id: false }
      ),
      required: true,
    },
    verificationStatus: {
      type: String,
      enum: ["demo", "imported", "verified", "pending"],
      default: "pending",
    },
    lastVerifiedAt: { type: Date },
    lastUpdatedAt: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true },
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

// Keep GeoJSON `location` in sync when valid latitude + longitude exist
trainingCentreSchema.pre("save", function () {
  if (
    typeof this.latitude === "number" &&
    typeof this.longitude === "number" &&
    Number.isFinite(this.latitude) &&
    Number.isFinite(this.longitude)
  ) {
    this.location = {
      type: "Point",
      coordinates: [this.longitude, this.latitude],
    };
  }
});

trainingCentreSchema.index({ centreCode: 1 }, { sparse: true });
trainingCentreSchema.index({ city: 1, state: 1 });
trainingCentreSchema.index({ pinCode: 1 });
trainingCentreSchema.index({ verificationStatus: 1 });
trainingCentreSchema.index({ isActive: 1 });
trainingCentreSchema.index({ location: "2dsphere" }, { sparse: true });

export const TrainingCentre =
  mongoose.models.TrainingCentre ??
  mongoose.model<ITrainingCentre>("TrainingCentre", trainingCentreSchema);
