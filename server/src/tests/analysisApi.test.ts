/**
 * Phase 6 Integration Tests — Analysis APIs & Snapshot Consistency
 * Covers test cases 12–16 from the Phase 6 specification.
 */

import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import dotenv from "dotenv";
import mongoose from "mongoose";
import type { Request, Response, NextFunction } from "express";

import app from "../app";
import { Resume } from "../models/Resume";
import { Sector } from "../models/Sector";
import { Skill } from "../models/Skill";
import { Occupation } from "../models/Occupation";
import { OccupationSkill } from "../models/OccupationSkill";
import { SkillGapAnalysis } from "../models/SkillGapAnalysis";
import {
  createAnalysis,
  listAnalyses,
  getAnalysisReport,
} from "../controllers/analysisController";
import { AppError } from "../middleware/errorHandler";

dotenv.config({ path: path.join(__dirname, "../../.env") });

let server: http.Server;
let baseUrl: string;

const TEST_USER_A = "test_clerk_user_a_phase6";
const TEST_USER_B = "test_clerk_user_b_phase6";

let createdIds: {
  resumeCompletedId?: mongoose.Types.ObjectId;
  resumeIncompleteId?: mongoose.Types.ObjectId;
  sectorId?: mongoose.Types.ObjectId;
  skillId?: mongoose.Types.ObjectId;
  occupationId?: mongoose.Types.ObjectId;
  occSkillId?: mongoose.Types.ObjectId;
  analysisIds: mongoose.Types.ObjectId[];
} = { analysisIds: [] };

// Helper to invoke an Express controller with mocked Clerk auth
async function callController(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<void>,
  opts: {
    userId?: string;
    body?: unknown;
    params?: Record<string, string>;
    query?: Record<string, string>;
  }
): Promise<{ status: number; body: Record<string, unknown> }> {
  let statusCode = 200;
  let jsonPayload: Record<string, unknown> = {};
  let nextErr: unknown = null;

  const req = {
    testUserId: opts.userId,
    body: opts.body ?? {},
    params: opts.params ?? {},
    query: opts.query ?? {},
  } as unknown as Request;

  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(data: Record<string, unknown>) {
      jsonPayload = data;
      return this;
    },
  } as unknown as Response;

  const next: NextFunction = (err?: unknown) => {
    if (err) nextErr = err;
  };

  await handler(req, res, next);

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

  // Start HTTP server on ephemeral port for unauthenticated route check
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === "object") {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });

  // Seed isolated test fixtures
  const sector = await Sector.create({
    name: "Phase6 Test Sector",
    slug: `phase6-test-sector-${Date.now()}`,
    isActive: true,
  });
  createdIds.sectorId = sector._id;

  const skill = await Skill.create({
    name: "TypeScript Test Skill",
    normalizedName: `typescript test skill ${Date.now()}`,
    category: "Programming",
    verificationStatus: "demo",
    sourceInformation: { name: "Phase 6 Test" },
  });
  createdIds.skillId = skill._id;

  const occ = await Occupation.create({
    title: "Phase 6 Test Developer",
    slug: `phase6-test-developer-${Date.now()}`,
    sector: sector._id,
    nsqfLevel: 6,
    verificationStatus: "demo",
    isActive: true,
    sourceInformation: { name: "Phase 6 Test" },
  });
  createdIds.occupationId = occ._id;

  const occSkill = await OccupationSkill.create({
    occupationId: occ._id,
    skillId: skill._id,
    competencyDescription: "Write strict TypeScript services",
    importanceWeight: 0.8,
    mandatory: true,
    proficiencyExpectation: "intermediate",
  });
  createdIds.occSkillId = occSkill._id;

  const resumeDone = await Resume.create({
    userId: TEST_USER_A,
    originalFileName: "user-a-resume.pdf",
    fileType: "pdf",
    fileSize: 1024,
    storageKey: `test-key-done-${Date.now()}`,
    status: "completed",
    extractedData: {
      skills: [
        {
          name: "TypeScript Test Skill",
          category: "Programming",
          evidence: "Built REST APIs in TypeScript",
        },
      ],
      education: [],
      experience: [],
      projects: [],
      certifications: [],
    },
  });
  createdIds.resumeCompletedId = resumeDone._id;

  const resumeIncomplete = await Resume.create({
    userId: TEST_USER_A,
    originalFileName: "user-a-pending.pdf",
    fileType: "pdf",
    fileSize: 512,
    storageKey: `test-key-pending-${Date.now()}`,
    status: "processing",
    extractedData: null,
  });
  createdIds.resumeIncompleteId = resumeIncomplete._id;
});

after(async () => {
  await SkillGapAnalysis.deleteMany({ _id: { $in: createdIds.analysisIds } });
  if (createdIds.occSkillId) await OccupationSkill.findByIdAndDelete(createdIds.occSkillId);
  if (createdIds.occupationId) await Occupation.findByIdAndDelete(createdIds.occupationId);
  if (createdIds.skillId) await Skill.findByIdAndDelete(createdIds.skillId);
  if (createdIds.sectorId) await Sector.findByIdAndDelete(createdIds.sectorId);
  if (createdIds.resumeCompletedId) await Resume.findByIdAndDelete(createdIds.resumeCompletedId);
  if (createdIds.resumeIncompleteId) await Resume.findByIdAndDelete(createdIds.resumeIncompleteId);

  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  await mongoose.disconnect();
});

test("12. Missing resume extraction is rejected with 400", async () => {
  const res = await callController(createAnalysis, {
    userId: TEST_USER_A,
    body: {
      resumeId: createdIds.resumeIncompleteId!.toString(),
      occupationId: createdIds.occupationId!.toString(),
    },
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
});

test("13. Unauthorized HTTP request to /api/analysis is rejected with 401", async () => {
  const resp = await fetch(`${baseUrl}/api/analysis`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      resumeId: createdIds.resumeCompletedId!.toString(),
      occupationId: createdIds.occupationId!.toString(),
    }),
  });
  assert.equal(resp.status, 401);
});

test("14. Access to another user's resume is rejected with 403", async () => {
  const res = await callController(createAnalysis, {
    userId: TEST_USER_B,
    body: {
      resumeId: createdIds.resumeCompletedId!.toString(),
      occupationId: createdIds.occupationId!.toString(),
    },
  });
  assert.equal(res.status, 403);
  assert.equal(res.body.success, false);
});

test("15. Analysis history retrieval returns only the authenticated user's analyses", async () => {
  const createRes = await callController(createAnalysis, {
    userId: TEST_USER_A,
    body: {
      resumeId: createdIds.resumeCompletedId!.toString(),
      occupationId: createdIds.occupationId!.toString(),
    },
  });
  assert.equal(createRes.status, 201);
  const analysisDoc = createRes.body.data as { _id: mongoose.Types.ObjectId; overallMatchScore: number };
  createdIds.analysisIds.push(analysisDoc._id);
  assert.equal(analysisDoc.overallMatchScore, 100);

  const histA = await callController(listAnalyses, { userId: TEST_USER_A });
  assert.equal(histA.status, 200);
  const itemsA = histA.body.data as Array<{ _id: mongoose.Types.ObjectId }>;
  assert.ok(itemsA.some((i) => i._id.toString() === analysisDoc._id.toString()));

  const histB = await callController(listAnalyses, { userId: TEST_USER_B });
  assert.equal(histB.status, 200);
  const itemsB = histB.body.data as Array<{ _id: mongoose.Types.ObjectId }>;
  assert.ok(!itemsB.some((i) => i._id.toString() === analysisDoc._id.toString()));
});

test("16. Historical report snapshot remains unchanged after occupation catalogue updates", async () => {
  const analysisId = createdIds.analysisIds[0].toString();

  // Mutate the occupation title and competency weight in catalogue
  await Occupation.findByIdAndUpdate(createdIds.occupationId, {
    title: "Mutated Occupation Title",
  });
  await OccupationSkill.findByIdAndUpdate(createdIds.occSkillId, {
    importanceWeight: 0.2,
  });

  const reportRes = await callController(getAnalysisReport, {
    userId: TEST_USER_A,
    params: { id: analysisId },
  });
  assert.equal(reportRes.status, 200);
  const report = reportRes.body.data as {
    overallMatchScore: number;
    occupationSnapshot: { title: string };
    competencyResults: Array<{ importanceWeight: number }>;
  };

  assert.equal(report.occupationSnapshot.title, "Phase 6 Test Developer");
  assert.equal(report.competencyResults[0].importanceWeight, 0.8);
  assert.equal(report.overallMatchScore, 100);
});
