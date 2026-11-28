/**
 * Phase 7 Integration Tests — Courses, Centres, Imports, Auth & Recommendations
 * Covers test cases 1–16 from Phase 7 specification.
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
import { Course } from "../models/Course";
import { CourseSkill } from "../models/CourseSkill";
import { TrainingCentre } from "../models/TrainingCentre";
import { Resume } from "../models/Resume";
import { Occupation } from "../models/Occupation";
import { SkillGapAnalysis } from "../models/SkillGapAnalysis";
import { CourseRecommendation } from "../models/CourseRecommendation";
import { importCoursesFromFile } from "../services/courseImportService";
import {
  generateCourseRecommendations,
  getCourseRecommendationById,
} from "../controllers/recommendationController";
import { AppError } from "../middleware/errorHandler";

dotenv.config({ path: path.join(__dirname, "../../.env") });

let server: http.Server;
let baseUrl: string;

const USER_A = "phase7_test_user_a";
const USER_B = "phase7_test_user_b";

const cleanup: {
  sectorId?: mongoose.Types.ObjectId;
  skillIds: mongoose.Types.ObjectId[];
  courseIds: mongoose.Types.ObjectId[];
  centreIds: mongoose.Types.ObjectId[];
  resumeId?: mongoose.Types.ObjectId;
  occId?: mongoose.Types.ObjectId;
  analysisId?: mongoose.Types.ObjectId;
  recIds: mongoose.Types.ObjectId[];
} = { skillIds: [], courseIds: [], centreIds: [], recIds: [] };

async function callRecController(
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
    name: "Phase7 Test Sector",
    slug: `phase7-test-sector-${Date.now()}`,
    isActive: true,
  });
  cleanup.sectorId = sector._id;

  const sk1 = await Skill.create({
    name: "Phase7 Python",
    normalizedName: `phase7 python ${Date.now()}`,
    category: "Programming",
    verificationStatus: "verified",
    sourceInformation: { name: "Phase 7 Test" },
  });
  cleanup.skillIds.push(sk1._id);

  const course1 = await Course.create({
    courseName: "Phase7 Verified PMKVY Python Course",
    slug: `phase7-verified-pmkvy-python-${Date.now()}`,
    courseCode: `P7-PY-${Date.now()}`,
    sector: sector._id,
    nsqfLevel: 5,
    duration: 240,
    durationUnit: "hours",
    skillsCovered: ["Phase7 Python"],
    schemeAssociations: [{ schemeName: "PMKVY 4.0", verified: true }],
    sourceInformation: { name: "NQR Test", identifier: "NQR-P7-001" },
    verificationStatus: "verified",
    isActive: true,
  });
  cleanup.courseIds.push(course1._id);

  await CourseSkill.create({
    courseId: course1._id,
    skillId: sk1._id,
    coverageLevel: "comprehensive",
  });

  const centre1 = await TrainingCentre.create({
    centreName: "Phase7 Bengaluru Test Centre",
    city: "Bengaluru",
    state: "Karnataka",
    pinCode: "560099",
    availableCourses: [course1._id],
    affiliatedSchemes: [{ schemeName: "PMKVY 4.0", verified: true }],
    sourceInformation: { name: "SIDH Test" },
    verificationStatus: "verified",
    isActive: true,
  });
  cleanup.centreIds.push(centre1._id);

  const occ = await Occupation.create({
    title: "Phase7 Test Analyst",
    slug: `phase7-test-analyst-${Date.now()}`,
    sector: sector._id,
    verificationStatus: "demo",
    isActive: true,
    sourceInformation: { name: "Phase 7 Test" },
  });
  cleanup.occId = occ._id;

  const resume = await Resume.create({
    userId: USER_A,
    originalFileName: "p7.pdf",
    fileType: "pdf",
    fileSize: 500,
    storageKey: `p7-key-${Date.now()}`,
    status: "completed",
    extractedData: { skills: [], education: [], experience: [], projects: [], certifications: [] },
  });
  cleanup.resumeId = resume._id;

  const analysis = await SkillGapAnalysis.create({
    userId: USER_A,
    resumeId: resume._id,
    occupationId: occ._id,
    analysisStatus: "completed",
    overallMatchScore: 0,
    totalCompetencies: 1,
    matchedCount: 0,
    partialCount: 0,
    missingCount: 1,
    totalWeight: 10,
    weightedScoreSum: 0,
    competencyResults: [
      {
        skillId: sk1._id,
        skillName: "Phase7 Python",
        skillCategory: "Programming",
        requiredCompetency: "Python data scripts",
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
    resumeSnapshot: { originalFileName: "p7.pdf", fileType: "pdf" },
    scoringMethod: "project-weighted-v1",
    scoringExplanation: "Test",
  });
  cleanup.analysisId = analysis._id;
});

after(async () => {
  await CourseRecommendation.deleteMany({ _id: { $in: cleanup.recIds } });
  if (cleanup.analysisId) await SkillGapAnalysis.findByIdAndDelete(cleanup.analysisId);
  if (cleanup.resumeId) await Resume.findByIdAndDelete(cleanup.resumeId);
  if (cleanup.occId) await Occupation.findByIdAndDelete(cleanup.occId);
  await TrainingCentre.deleteMany({ _id: { $in: cleanup.centreIds } });
  await CourseSkill.deleteMany({ courseId: { $in: cleanup.courseIds } });
  await Course.deleteMany({ _id: { $in: cleanup.courseIds } });
  await Skill.deleteMany({ _id: { $in: cleanup.skillIds } });
  if (cleanup.sectorId) await Sector.findByIdAndDelete(cleanup.sectorId);
  if (server) await new Promise<void>((r) => server.close(() => r()));
  await mongoose.disconnect();
});

test("Course retrieval, search, NSQF/PMKVY filters, and error handling", async () => {
  const listRes = await fetch(`${baseUrl}/api/courses?search=Phase7%20Verified&nsqfLevel=5&pmkvy=true`);
  assert.equal(listRes.status, 200);
  const listJson = (await listRes.json()) as { data: Array<{ _id: string }> };
  assert.ok(listJson.data.some((c) => c._id === cleanup.courseIds[0].toString()));

  const notFound = await fetch(`${baseUrl}/api/courses/507f1f77bcf86cd799439011`);
  assert.equal(notFound.status, 404);
});

test("Centre search by city, PIN code, and course-centre relationship", async () => {
  const byCity = await fetch(`${baseUrl}/api/centres?city=Bengaluru&pinCode=560099`);
  assert.equal(byCity.status, 200);
  const cityJson = (await byCity.json()) as { data: Array<{ _id: string }> };
  assert.ok(cityJson.data.some((c) => c._id === cleanup.centreIds[0].toString()));

  const courseCentres = await fetch(`${baseUrl}/api/courses/${cleanup.courseIds[0].toString()}/centres`);
  assert.equal(courseCentres.status, 200);
  const ccJson = (await courseCentres.json()) as { data: Array<{ _id: string }> };
  assert.ok(ccJson.data.some((c) => c._id === cleanup.centreIds[0].toString()));
});

test("Invalid data import rejects invalid rows and detects duplicates on dry-run", async () => {
  const existingCourse = await Course.findById(cleanup.courseIds[0]).select("courseCode").lean();
  const csvContent = [
    "courseName,sector,courseCode",
    ",Phase7 Test Sector,BAD-1", // invalid empty courseName
    `Phase7 Verified PMKVY Python Course,Phase7 Test Sector,${existingCourse?.courseCode ?? ""}`, // duplicate by courseCode
  ].join("\n");

  const fakeFile = {
    buffer: Buffer.from(csvContent, "utf-8"),
    mimetype: "text/csv",
    originalname: "test-courses.csv",
  } as Express.Multer.File;

  const res = await importCoursesFromFile(fakeFile, true);
  assert.equal(res.total, 2);
  assert.equal(res.failed, 1);
  assert.equal(res.updated, 1);
  assert.equal(res.errors[0].row, 1);
});

test("Unauthorized admin access is rejected with 401", async () => {
  const r1 = await fetch(`${baseUrl}/api/admin/courses`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ courseName: "Unauthorized", sector: "IT" }),
  });
  assert.equal(r1.status, 401);

  const r2 = await fetch(`${baseUrl}/api/admin/centres`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ centreName: "Unauthorized", city: "X", state: "Y" }),
  });
  assert.equal(r2.status, 401);
});

test("Recommendation generation and ownership enforcement", async () => {
  // User B cannot generate recommendations for User A's analysis
  const forbidden = await callRecController(generateCourseRecommendations, {
    userId: USER_B,
    body: { analysisId: cleanup.analysisId!.toString() },
  });
  assert.equal(forbidden.status, 403);

  // User A can generate and retrieve
  const created = await callRecController(generateCourseRecommendations, {
    userId: USER_A,
    body: { analysisId: cleanup.analysisId!.toString() },
  });
  assert.equal(created.status, 201);
  const recDoc = created.body.data as {
    _id: mongoose.Types.ObjectId;
    recommendedCourses: Array<{ courseId: string; coveredMissingSkills: string[] }>;
  };
  cleanup.recIds.push(recDoc._id);
  assert.ok(
    recDoc.recommendedCourses.some(
      (rc) =>
        rc.courseId.toString() === cleanup.courseIds[0].toString() &&
        rc.coveredMissingSkills.includes("Phase7 Python")
    )
  );

  // User B cannot read User A's recommendation
  const readForbidden = await callRecController(getCourseRecommendationById, {
    userId: USER_B,
    params: { id: recDoc._id.toString() },
  });
  assert.equal(readForbidden.status, 403);
});
