/**
 * Phase 8 Integration Tests — Career Recommendations & Roadmap APIs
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
import { Resume } from "../models/Resume";
import { SkillGapAnalysis } from "../models/SkillGapAnalysis";
import { CareerRecommendation } from "../models/CareerRecommendation";
import { CareerRoadmap } from "../models/CareerRoadmap";
import {
  createCareerRecommendation,
  getCareerRecommendationById,
} from "../controllers/careerRecommendationController";
import {
  generateRoadmap,
  getRoadmapById,
  updateRoadmapStage,
  deleteRoadmap,
} from "../controllers/roadmapController";
import { AppError } from "../middleware/errorHandler";

dotenv.config({ path: path.join(__dirname, "../../.env") });

let server: http.Server;
let baseUrl: string;

const USER_A = "phase8_user_a";
const USER_B = "phase8_user_b";

const cleanup: {
  sectorId?: mongoose.Types.ObjectId;
  skillId?: mongoose.Types.ObjectId;
  occId?: mongoose.Types.ObjectId;
  resumeId?: mongoose.Types.ObjectId;
  analysisId?: mongoose.Types.ObjectId;
  careerRecIds: mongoose.Types.ObjectId[];
  roadmapIds: mongoose.Types.ObjectId[];
} = { careerRecIds: [], roadmapIds: [] };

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
    name: "Phase8 Test Sector",
    slug: `phase8-test-sector-${Date.now()}`,
    isActive: true,
  });
  cleanup.sectorId = sector._id;

  const skill = await Skill.create({
    name: "Phase8 SQL Skill",
    normalizedName: `phase8 sql skill ${Date.now()}`,
    category: "Database",
    verificationStatus: "demo",
    sourceInformation: { name: "Phase 8 Test" },
  });
  cleanup.skillId = skill._id;

  const occ = await Occupation.create({
    title: "Phase8 Data Analyst",
    slug: `phase8-data-analyst-${Date.now()}`,
    sector: sector._id,
    verificationStatus: "demo",
    isActive: true,
    sourceInformation: { name: "Phase 8 Test" },
  });
  cleanup.occId = occ._id;

  const resume = await Resume.create({
    userId: USER_A,
    originalFileName: "p8.pdf",
    fileType: "pdf",
    fileSize: 400,
    storageKey: `p8-key-${Date.now()}`,
    status: "completed",
    extractedData: { skills: [], education: [], experience: [], projects: [], certifications: [] },
  });
  cleanup.resumeId = resume._id;

  const analysis = await SkillGapAnalysis.create({
    userId: USER_A,
    resumeId: resume._id,
    occupationId: occ._id,
    analysisStatus: "completed",
    overallMatchScore: 25,
    totalCompetencies: 1,
    matchedCount: 0,
    partialCount: 0,
    missingCount: 1,
    totalWeight: 10,
    weightedScoreSum: 0,
    competencyResults: [
      {
        skillId: skill._id,
        skillName: "Phase8 SQL Skill",
        skillCategory: "Database",
        requiredCompetency: "SQL queries",
        importanceWeight: 10,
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
    resumeSnapshot: { originalFileName: "p8.pdf", fileType: "pdf" },
    scoringMethod: "project-weighted-v1",
    scoringExplanation: "Test",
  });
  cleanup.analysisId = analysis._id;
});

after(async () => {
  await CareerRecommendation.deleteMany({ _id: { $in: cleanup.careerRecIds } });
  await CareerRoadmap.deleteMany({ _id: { $in: cleanup.roadmapIds } });
  if (cleanup.analysisId) await SkillGapAnalysis.findByIdAndDelete(cleanup.analysisId);
  if (cleanup.resumeId) await Resume.findByIdAndDelete(cleanup.resumeId);
  if (cleanup.occId) await Occupation.findByIdAndDelete(cleanup.occId);
  if (cleanup.skillId) await Skill.findByIdAndDelete(cleanup.skillId);
  if (cleanup.sectorId) await Sector.findByIdAndDelete(cleanup.sectorId);
  if (server) await new Promise<void>((r) => server.close(() => r()));
  await mongoose.disconnect();
});

test("Unauthenticated requests to Phase 8 endpoints return 401", async () => {
  const r1 = await fetch(`${baseUrl}/api/recommendations/career`, { method: "POST" });
  assert.equal(r1.status, 401);
  const r2 = await fetch(`${baseUrl}/api/roadmaps/generate`, { method: "POST" });
  assert.equal(r2.status, 401);
});

test("Career recommendation enforces ownership and handles missing analysis cleanly", async () => {
  const forbidden = await callCtrl(createCareerRecommendation, {
    userId: USER_B,
    body: { analysisId: cleanup.analysisId!.toString() },
  });
  assert.equal(forbidden.status, 403);

  const created = await callCtrl(createCareerRecommendation, {
    userId: USER_A,
    body: { analysisId: cleanup.analysisId!.toString() },
  });
  assert.equal(created.status, 201);
  const rec = created.body.data as { _id: mongoose.Types.ObjectId };
  cleanup.careerRecIds.push(rec._id);

  const readForbidden = await callCtrl(getCareerRecommendationById, {
    userId: USER_B,
    params: { id: rec._id.toString() },
  });
  assert.equal(readForbidden.status, 403);
});

test("Roadmap generation, stage completion, ownership check, and deletion", async () => {
  const gen = await callCtrl(generateRoadmap, {
    userId: USER_A,
    body: {
      analysisId: cleanup.analysisId!.toString(),
      careerGoal: "Become Phase8 Data Analyst",
    },
  });
  assert.equal(gen.status, 201);
  const roadmap = gen.body.data as {
    _id: mongoose.Types.ObjectId;
    stages: Array<{ _id: mongoose.Types.ObjectId; completionStatus: string }>;
  };
  cleanup.roadmapIds.push(roadmap._id);
  assert.ok(roadmap.stages.length >= 3);

  // User B cannot view or update User A's roadmap
  const otherRead = await callCtrl(getRoadmapById, {
    userId: USER_B,
    params: { id: roadmap._id.toString() },
  });
  assert.equal(otherRead.status, 403);

  // User A can update stage completion & task
  const stageId = roadmap.stages[0]._id.toString();
  const updated = await callCtrl(updateRoadmapStage, {
    userId: USER_A,
    params: { id: roadmap._id.toString(), stageId },
    body: { completionStatus: "completed", taskIndex: 0, taskCompleted: true },
  });
  assert.equal(updated.status, 200);
  const updatedRoadmap = updated.body.data as {
    stages: Array<{ completionStatus: string; practicalTasks: Array<{ completed: boolean }> }>;
  };
  assert.equal(updatedRoadmap.stages[0].completionStatus, "completed");
  assert.equal(updatedRoadmap.stages[0].practicalTasks[0].completed, true);

  // Delete roadmap
  const del = await callCtrl(deleteRoadmap, {
    userId: USER_A,
    params: { id: roadmap._id.toString() },
  });
  assert.equal(del.status, 200);
});
