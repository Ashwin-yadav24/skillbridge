/**
 * Phase 10 Integration Tests — Progress, Projects, Notifications, Reassessment & Auth
 */

import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import dotenv from "dotenv";
import mongoose from "mongoose";
import type { Request, Response, NextFunction } from "express";

import app from "../app";
import { Sector } from "../models/Sector";
import { Skill } from "../models/Skill";
import { Occupation } from "../models/Occupation";
import { OccupationSkill } from "../models/OccupationSkill";
import { Course } from "../models/Course";
import { Resume } from "../models/Resume";
import { SkillGapAnalysis } from "../models/SkillGapAnalysis";
import { StudentSkillProgress } from "../models/StudentSkillProgress";
import { CourseProgress } from "../models/CourseProgress";
import { StudentProject } from "../models/StudentProject";
import { ProgressActivity } from "../models/ProgressActivity";
import { Notification } from "../models/Notification";
import {
  createSkillProgress,
  updateSkillProgress,
  createCourseProgress,
  updateCourseProgress,
  postReassessSkillGap,
  getOverview,
} from "../controllers/progressController";
import {
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
} from "../controllers/projectController";
import {
  listNotifications,
  markNotificationRead,
} from "../controllers/notificationController";
import { AppError } from "../middleware/errorHandler";

dotenv.config({ path: path.join(__dirname, "../../.env") });

let server: http.Server;
let baseUrl: string;

const USER_A = "phase10_user_a";
const USER_B = "phase10_user_b";
const USER_EMPTY = "phase10_user_empty";

const cleanup: {
  sectorId?: mongoose.Types.ObjectId;
  skillId?: mongoose.Types.ObjectId;
  occId?: mongoose.Types.ObjectId;
  occSkillId?: mongoose.Types.ObjectId;
  courseId?: mongoose.Types.ObjectId;
  resumeId?: mongoose.Types.ObjectId;
  analysisIds: mongoose.Types.ObjectId[];
} = { analysisIds: [] };

async function callCtrl(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<void>,
  opts: { userId?: string; body?: unknown; params?: Record<string, string> }
): Promise<{ status: number; body: Record<string, unknown> }> {
  let statusCode = 200;
  let jsonPayload: Record<string, unknown> = {};
  let nextErr: unknown = null;

  const req = {
    testUserId: opts.userId,
    body: opts.body ?? {},
    params: opts.params ?? {},
    query: {},
  } as unknown as Request;

  const res = {
    status(c: number) {
      statusCode = c;
      return this;
    },
    json(d: Record<string, unknown>) {
      jsonPayload = d;
      return this;
    },
  } as unknown as Response;

  await handler(req, res, (err?: unknown) => {
    if (err) nextErr = err;
  });

  if (nextErr) {
    const appErr = nextErr as AppError;
    return {
      status: appErr.statusCode ?? 500,
      body: { success: false, message: appErr.message },
    };
  }
  return { status: statusCode, body: jsonPayload };
}

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI as string);
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === "object") baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  const sector = await Sector.create({
    name: "Phase10 Test Sector",
    slug: `phase10-sector-${Date.now()}`,
    isActive: true,
  });
  cleanup.sectorId = sector._id;

  const skill = await Skill.create({
    name: "Phase10 GraphQL",
    normalizedName: `phase10 graphql ${Date.now()}`,
    category: "Backend",
    verificationStatus: "demo",
    sourceInformation: { name: "Phase 10 Test" },
  });
  cleanup.skillId = skill._id;

  const occ = await Occupation.create({
    title: "Phase10 API Engineer",
    slug: `phase10-api-eng-${Date.now()}`,
    sector: sector._id,
    verificationStatus: "demo",
    isActive: true,
    sourceInformation: { name: "Phase 10 Test" },
  });
  cleanup.occId = occ._id;

  const occSkill = await OccupationSkill.create({
    occupationId: occ._id,
    skillId: skill._id,
    competencyDescription: "Build GraphQL schemas",
    importanceWeight: 1.0,
    mandatory: true,
    proficiencyExpectation: "intermediate",
  });
  cleanup.occSkillId = occSkill._id;

  const course = await Course.create({
    courseName: "Phase10 GraphQL Course",
    slug: `phase10-graphql-course-${Date.now()}`,
    sector: sector._id,
    verificationStatus: "demo",
    isActive: true,
    sourceInformation: { name: "Phase 10 Test" },
  });
  cleanup.courseId = course._id;

  const resume = await Resume.create({
    userId: USER_A,
    originalFileName: "p10.pdf",
    fileType: "pdf",
    fileSize: 300,
    storageKey: `p10-key-${Date.now()}`,
    status: "completed",
    extractedData: { skills: [], education: [], experience: [], projects: [], certifications: [] },
  });
  cleanup.resumeId = resume._id;

  const initialAnalysis = await SkillGapAnalysis.create({
    userId: USER_A,
    resumeId: resume._id,
    occupationId: occ._id,
    analysisStatus: "completed",
    overallMatchScore: 0,
    totalCompetencies: 1,
    matchedCount: 0,
    partialCount: 0,
    missingCount: 1,
    totalWeight: 1,
    weightedScoreSum: 0,
    competencyResults: [
      {
        skillId: skill._id,
        skillName: "Phase10 GraphQL",
        skillCategory: "Backend",
        requiredCompetency: "Build GraphQL schemas",
        importanceWeight: 1,
        mandatory: true,
        proficiencyExpectation: "intermediate",
        matchStatus: "MISSING",
        matchValue: 0,
        matchedResumeSkill: null,
        resumeEvidence: null,
        matchingMethod: "none",
        explanation: "Missing",
      },
    ],
    confirmedSkillsSnapshot: [],
    occupationSnapshot: {
      title: occ.title,
      slug: occ.slug,
      sectorName: sector.name,
      verificationStatus: "demo",
    },
    resumeSnapshot: { originalFileName: "p10.pdf", fileType: "pdf" },
    scoringMethod: "project-weighted-v1",
    scoringExplanation: "Test",
  });
  cleanup.analysisIds.push(initialAnalysis._id);
});

after(async () => {
  await StudentSkillProgress.deleteMany({ userId: { $in: [USER_A, USER_B] } });
  await CourseProgress.deleteMany({ userId: { $in: [USER_A, USER_B] } });
  await StudentProject.deleteMany({ userId: { $in: [USER_A, USER_B] } });
  await ProgressActivity.deleteMany({ userId: { $in: [USER_A, USER_B] } });
  await Notification.deleteMany({ userId: { $in: [USER_A, USER_B] } });
  await SkillGapAnalysis.deleteMany({
    $or: [{ _id: { $in: cleanup.analysisIds } }, { userId: USER_A }],
  });
  if (cleanup.resumeId) await Resume.findByIdAndDelete(cleanup.resumeId);
  if (cleanup.occSkillId) await OccupationSkill.findByIdAndDelete(cleanup.occSkillId);
  if (cleanup.occId) await Occupation.findByIdAndDelete(cleanup.occId);
  if (cleanup.courseId) await Course.findByIdAndDelete(cleanup.courseId);
  if (cleanup.skillId) await Skill.findByIdAndDelete(cleanup.skillId);
  if (cleanup.sectorId) await Sector.findByIdAndDelete(cleanup.sectorId);
  if (server) await new Promise<void>((r) => server.close(() => r()));
  await mongoose.disconnect();
});

test("Skill progress creation, update, duplicate prevention (409), and ownership (403)", async () => {
  const c1 = await callCtrl(createSkillProgress, {
    userId: USER_A,
    body: {
      skillName: "Phase10 GraphQL",
      occupationId: cleanup.occId!.toString(),
      proficiencyLevel: "Beginner",
      learningStatus: "Learning",
    },
  });
  assert.equal(c1.status, 201);
  const sk = c1.body.data as { _id: mongoose.Types.ObjectId; verificationStatus: string };
  assert.equal(sk.verificationStatus, "student_reported");

  // Duplicate -> 409
  const dup = await callCtrl(createSkillProgress, {
    userId: USER_A,
    body: {
      skillName: "Phase10 GraphQL",
      occupationId: cleanup.occId!.toString(),
    },
  });
  assert.equal(dup.status, 409);

  // User B cannot update User A's skill -> 403
  const forbidden = await callCtrl(updateSkillProgress, {
    userId: USER_B,
    params: { id: sk._id.toString() },
    body: { proficiencyLevel: "Advanced" },
  });
  assert.equal(forbidden.status, 403);

  // User A updates to Practiced with evidence
  const upd = await callCtrl(updateSkillProgress, {
    userId: USER_A,
    params: { id: sk._id.toString() },
    body: {
      proficiencyLevel: "Intermediate",
      learningStatus: "Practiced",
      evidenceReferences: ["Built GraphQL API for Phase10 project"],
    },
  });
  assert.equal(upd.status, 200);
  const updDoc = upd.body.data as { previousProficiencyLevel: string; proficiencyLevel: string };
  assert.equal(updDoc.previousProficiencyLevel, "Beginner");
  assert.equal(updDoc.proficiencyLevel, "Intermediate");
});

test("Course progress tracking, duplicate check, and student_reported status", async () => {
  const c1 = await callCtrl(createCourseProgress, {
    userId: USER_A,
    body: { courseId: cleanup.courseId!.toString(), status: "in_progress", progressPercentage: 40 },
  });
  assert.equal(c1.status, 201);
  const cp = c1.body.data as { _id: mongoose.Types.ObjectId; verificationStatus: string };
  assert.equal(cp.verificationStatus, "student_reported");

  const dup = await callCtrl(createCourseProgress, {
    userId: USER_A,
    body: { courseId: cleanup.courseId!.toString() },
  });
  assert.equal(dup.status, 409);

  const upd = await callCtrl(updateCourseProgress, {
    userId: USER_A,
    params: { id: cp._id.toString() },
    body: { status: "completed", progressPercentage: 100 },
  });
  assert.equal(upd.status, 200);
});

test("Project CRUD, unsafe URL validation (400), and ownership (403)", async () => {
  const badUrl = await callCtrl(createProject, {
    userId: USER_A,
    body: { title: "Bad URL Project", githubUrl: "javascript:alert(1)" },
  });
  assert.equal(badUrl.status, 400);

  const ok = await callCtrl(createProject, {
    userId: USER_A,
    body: {
      title: "GraphQL Portfolio App",
      technologies: ["TypeScript", "GraphQL"],
      relatedSkills: ["Phase10 GraphQL"],
      githubUrl: "https://github.com/example/graphql-app",
      status: "completed",
    },
  });
  assert.equal(ok.status, 201);
  const proj = ok.body.data as { _id: mongoose.Types.ObjectId };

  const otherRead = await callCtrl(getProjectById, {
    userId: USER_B,
    params: { id: proj._id.toString() },
  });
  assert.equal(otherRead.status, 403);

  const upd = await callCtrl(updateProject, {
    userId: USER_A,
    params: { id: proj._id.toString() },
    body: { status: "completed" },
  });
  assert.equal(upd.status, 200);

  const del = await callCtrl(deleteProject, {
    userId: USER_A,
    params: { id: proj._id.toString() },
  });
  assert.equal(del.status, 200);
});

test("Skill-gap reassessment preserves historical analysis and computes comparison", async () => {
  const res = await callCtrl(postReassessSkillGap, {
    userId: USER_A,
    body: { occupationId: cleanup.occId!.toString() },
  });
  assert.equal(res.status, 201);

  const data = res.body.data as {
    analysis: { _id: mongoose.Types.ObjectId; overallMatchScore: number };
    comparison: {
      previousScore: number;
      currentScore: number;
      scoreDifference: number;
      newlyMatchedSkills: string[];
    };
  };
  cleanup.analysisIds.push(data.analysis._id);

  assert.equal(data.comparison.previousScore, 0);
  assert.equal(data.comparison.currentScore, 100);
  assert.equal(data.comparison.scoreDifference, 100);
  assert.deepEqual(data.comparison.newlyMatchedSkills, ["Phase10 GraphQL"]);

  // Historical record remains untouched
  const old = await SkillGapAnalysis.findById(cleanup.analysisIds[0]).lean();
  assert.equal(old?.overallMatchScore, 0);
});

test("Notifications deduplicate and support mark-as-read; empty dashboard returns zeroed real state", async () => {
  const n1 = await callCtrl(listNotifications, { userId: USER_A });
  assert.equal(n1.status, 200);
  const items = n1.body.data as Array<{ _id: mongoose.Types.ObjectId }>;
  assert.ok(items.length >= 1);

  // Calling again does not duplicate
  const n2 = await callCtrl(listNotifications, { userId: USER_A });
  assert.equal((n2.body.data as unknown[]).length, items.length);

  const mark = await callCtrl(markNotificationRead, {
    userId: USER_A,
    params: { id: items[0]._id.toString() },
  });
  assert.equal(mark.status, 200);

  const emptyOverview = await callCtrl(getOverview, { userId: USER_EMPTY });
  assert.equal(emptyOverview.status, 200);
  const ov = emptyOverview.body.data as {
    summary: { totalSkillsTracked: number; currentSkillMatchScore: number | null };
    analytics: { scoreHistory: unknown[] };
  };
  assert.equal(ov.summary.totalSkillsTracked, 0);
  assert.equal(ov.summary.currentSkillMatchScore, null);
  assert.equal(ov.analytics.scoreHistory.length, 0);
});

test("Unauthenticated requests to Phase 10 endpoints return 401", async () => {
  const r1 = await fetch(`${baseUrl}/api/progress/overview`);
  assert.equal(r1.status, 401);
  const r2 = await fetch(`${baseUrl}/api/projects`);
  assert.equal(r2.status, 401);
  const r3 = await fetch(`${baseUrl}/api/notifications`);
  assert.equal(r3.status, 401);
});
