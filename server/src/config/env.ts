import dotenv from "dotenv";
import path from "path";

// Load .env from the server directory
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

export const env = {
  PORT: parseInt(process.env.PORT || "5001", 10),
  NODE_ENV: process.env.NODE_ENV || "development",
  MONGODB_URI: process.env.MONGODB_URI || "",
  CLIENT_URL: process.env.CLIENT_URL || "http://localhost:3000",
  // Clerk — read by @clerk/express automatically from process.env
  // CLERK_SECRET_KEY must be set in .env (never committed)
  CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY || "",
  CLERK_WEBHOOK_SIGNING_SECRET: process.env.CLERK_WEBHOOK_SIGNING_SECRET || "",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
  ARCJET_KEY: process.env.ARCJET_KEY || "",
  RESEND_API_KEY: process.env.RESEND_API_KEY || "",
  RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL || "",
  FEEDBACK_TO_EMAIL: process.env.FEEDBACK_TO_EMAIL || "",
  FEEDBACK_FROM_EMAIL: process.env.FEEDBACK_FROM_EMAIL || "",
} as const;
