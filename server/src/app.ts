import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { clerkMiddleware } from "@clerk/express";

import { env } from "./config/env";
import healthRouter from "./routes/health";
import usersRouter from "./routes/users";
import resumesRouter from "./routes/resumes";
import occupationsRouter from "./routes/occupations";
import adminOccupationsRouter from "./routes/admin/occupations";
import analysisRouter from "./routes/analysis";
import coursesRouter from "./routes/courses";
import centresRouter from "./routes/centres";
import recommendationsRouter from "./routes/recommendations";
import roadmapsRouter from "./routes/roadmaps";
import assistantRouter from "./routes/assistant";
import websiteAssistantRouter from "./routes/websiteAssistant";
import feedbackRouter from "./routes/feedback";
import searchRouter from "./routes/search";
import progressRouter from "./routes/progress";
import projectsRouter from "./routes/projects";
import notificationsRouter from "./routes/notifications";
import adminCoursesRouter from "./routes/admin/courses";
import adminCentresRouter from "./routes/admin/centres";
import adminKnowledgeRouter from "./routes/admin/knowledge";
import adminOverviewRouter from "./routes/admin/overview";
import adminStudentsRouter from "./routes/admin/students";
import adminSkillsRouter from "./routes/admin/skills";
import webhooksRouter from "./routes/webhooks";
import opportunitiesRouter from "./routes/opportunities";
import adminOpportunitiesRouter from "./routes/admin/opportunities";
import { requestIdMiddleware, sanitizeNoSqlInput } from "./middleware/security";
import { arcjetProtect, isArcjetConfigured } from "./middleware/arcjet";
import { notFoundHandler, globalErrorHandler } from "./middleware/errorHandler";

const app = express();
app.set("trust proxy", 1);

// --------------- Security middleware ---------------
app.use(requestIdMiddleware);
app.use(helmet());

const allowedOrigins = new Set(
  [
    ...env.CLIENT_URL.split(",").map((s) => s.trim()).filter(Boolean),
    "http://localhost:3000",
    "https://skillbridge-beige-five.vercel.app",
  ]
);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (curl, server-to-server) and allowlisted origins
      if (
        !origin ||
        allowedOrigins.has(origin) ||
        /^https:\/\/skillbridge[a-z0-9-]*\.vercel\.app$/i.test(origin)
      ) {
        callback(null, true);
      } else {
        callback(new Error(`CORS blocked for origin: ${origin}`));
      }
    },
    credentials: true,
  })
);

// --------------- Clerk session verification ---------------
// Attaches auth context to every request; individual routes
// enforce authentication via the requireAuth guard.
app.use(clerkMiddleware());

// --------------- Health check (exempt from Arcjet internal probe noise) ---------------
app.use("/api/health", healthRouter);

// --------------- Arcjet WAF & Rate limiting ---------------
app.use(arcjetProtect("global"));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === "development" ? 5000 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "development" || isArcjetConfigured(),
  message: { success: false, message: "Too many requests, please try again later." },
});
app.use(limiter);

// --------------- Webhooks (raw body required BEFORE express.json) ---------------
app.use("/api/webhooks", webhooksRouter);

// --------------- Body parsing & NoSQL sanitization ---------------
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeNoSqlInput);

// --------------- Routes ---------------
app.use("/api/users", usersRouter);
app.use("/api/resumes", resumesRouter);
app.use("/api/occupations", occupationsRouter);
app.use("/api/opportunities", opportunitiesRouter);
app.use("/api/admin/occupations", adminOccupationsRouter);
app.use("/api/admin/opportunities", adminOpportunitiesRouter);
app.use("/api/analysis", analysisRouter);
app.use("/api/courses", coursesRouter);
app.use("/api/centres", centresRouter);
app.use("/api/recommendations", recommendationsRouter);
app.use("/api/roadmaps", roadmapsRouter);
app.use("/api/assistant", assistantRouter);
app.use("/api/website-assistant", websiteAssistantRouter);
app.use("/api/feedback", feedbackRouter);
app.use("/api/search", searchRouter);
app.use("/api/progress", progressRouter);
app.use("/api/projects", projectsRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/admin/courses", adminCoursesRouter);
app.use("/api/admin/centres", adminCentresRouter);
app.use("/api/admin/knowledge", adminKnowledgeRouter);
app.use("/api/admin/overview", adminOverviewRouter);
app.use("/api/admin/students", adminStudentsRouter);
app.use("/api/admin/skills", adminSkillsRouter);

// --------------- Error handling ---------------
app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
