/**
 * Phase 11 Security, RBAC & Admin Management Tests
 */

import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import dns from "node:dns";
import dotenv from "dotenv";

dns.setServers(["8.8.8.8", "1.1.1.1"]);
import mongoose from "mongoose";
import type { Request, Response, NextFunction } from "express";

import app from "../app";
import { User } from "../models/User";
import { Skill } from "../models/Skill";
import {
  getAdminOverview,
  adminListStudents,
  adminUpdateStudentStatus,
  adminCreateSkill,
  adminDeleteSkill,
} from "../controllers/adminManagementController";
import {
  stripDangerousKeys,
  hasValidFileSignature,
} from "../middleware/security";

dotenv.config({ path: path.join(__dirname, "../../.env") });

let server: http.Server;
let baseUrl: string;
let testStudentId: mongoose.Types.ObjectId | undefined;
let testSkillId: mongoose.Types.ObjectId | undefined;

function mockReqRes(
  body: Record<string, unknown> = {},
  params: Record<string, string> = {},
  query: Record<string, string> = {}
) {
  let statusCode = 200;
  let jsonBody: unknown;
  let nextErr: unknown;

  const req = {
    body,
    params,
    query,
    auth: { userId: "phase11_admin_clerk" },
  } as unknown as Request;

  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: unknown) {
      jsonBody = payload;
      return this;
    },
  } as unknown as Response;

  const next: NextFunction = (err?: unknown) => {
    if (err) nextErr = err;
  };

  return {
    req,
    res,
    next,
    getResult: () => ({ statusCode, jsonBody, nextErr }),
  };
}

before(async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI missing in server/.env");
  await mongoose.connect(uri);

  server = app.listen(0);
  const addr = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${addr.port}`;

  const student = await User.create({
    clerkId: `phase11_student_${Date.now()}`,
    name: "Phase11 Test Student",
    email: `phase11_${Date.now()}@example.com`,
    role: "student",
    accountStatus: "active",
  });
  testStudentId = student._id as mongoose.Types.ObjectId;
});

after(async () => {
  if (testStudentId) await User.deleteOne({ _id: testStudentId });
  if (testSkillId) await Skill.deleteOne({ _id: testSkillId });
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  await mongoose.disconnect();
});

test("1. Health endpoint returns 200 with X-Request-Id header and DB status", async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.ok(res.headers.get("x-request-id"), "Expected X-Request-Id header");
  const json = (await res.json()) as { success: boolean; database: string };
  assert.equal(json.success, true);
  assert.equal(json.database, "connected");
});

test("2. Unauthenticated requests to all admin endpoints return 401", async () => {
  const endpoints = [
    ["GET", "/api/admin/overview"],
    ["GET", "/api/admin/students"],
    ["GET", "/api/admin/skills"],
    ["GET", "/api/admin/occupations"],
    ["GET", "/api/admin/courses"],
    ["GET", "/api/admin/centres"],
    ["GET", "/api/admin/knowledge"],
  ] as const;

  for (const [method, url] of endpoints) {
    const res = await fetch(`${baseUrl}${url}`, { method });
    assert.equal(res.status, 401, `Expected 401 for ${method} ${url}`);
  }
});

test("3. NoSQL operator injection sanitizer strips $ and dotted keys recursively", () => {
  const payload: Record<string, unknown> = {
    name: "Valid",
    $where: "1 === 1",
    nested: {
      $gt: "",
      "user.role": "admin",
      safeKey: 42,
    },
  };
  stripDangerousKeys(payload);
  assert.equal("$where" in payload, false);
  const nested = payload.nested as Record<string, unknown>;
  assert.equal("$gt" in nested, false);
  assert.equal("user.role" in nested, false);
  assert.equal(nested.safeKey, 42);
});

test("4. File magic-byte validation accepts real PDF/DOCX headers and rejects spoofed buffers", () => {
  const validPdf = Buffer.from("%PDF-1.7\n...", "ascii");
  const fakePdf = Buffer.from("<script>alert(1)</script>", "ascii");
  const validDocx = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
  const fakeDocx = Buffer.from("not a zip archive", "ascii");

  assert.equal(hasValidFileSignature(validPdf, "resume.pdf"), true);
  assert.equal(hasValidFileSignature(fakePdf, "resume.pdf"), false);
  assert.equal(hasValidFileSignature(validDocx, "cv.docx"), true);
  assert.equal(hasValidFileSignature(fakeDocx, "cv.docx"), false);
});

test("5. Admin overview controller returns real MongoDB aggregation counts", async () => {
  const call = mockReqRes();
  await getAdminOverview(call.req, call.res, call.next);
  const res = call.getResult();
  assert.equal(res.nextErr, undefined);
  assert.equal(res.statusCode, 200);
  const payload = res.jsonBody as {
    success: boolean;
    data: { counts: Record<string, number> };
  };
  assert.equal(payload.success, true);
  assert.equal(typeof payload.data.counts.totalStudents, "number");
  assert.equal(typeof payload.data.counts.totalOccupations, "number");
  assert.equal(typeof payload.data.counts.totalCourses, "number");
});

test("6. Admin student management lists permitted metadata only and suspends/reactivates accounts", async () => {
  const listCall = mockReqRes({}, {}, { search: "Phase11 Test Student" });
  await adminListStudents(listCall.req, listCall.res, listCall.next);
  const listRes = listCall.getResult();
  assert.equal(listRes.statusCode, 200);
  const listJson = listRes.jsonBody as {
    data: Array<Record<string, unknown>>;
  };
  assert.ok(listJson.data.length >= 1);
  assert.equal("resumes" in listJson.data[0], false);

  const suspendCall = mockReqRes(
    { accountStatus: "suspended" },
    { id: testStudentId!.toString() }
  );
  await adminUpdateStudentStatus(suspendCall.req, suspendCall.res, suspendCall.next);
  assert.equal(suspendCall.getResult().statusCode, 200);

  const updated = await User.findById(testStudentId).lean();
  assert.equal(updated?.accountStatus, "suspended");

  const reactivateCall = mockReqRes(
    { accountStatus: "active" },
    { id: testStudentId!.toString() }
  );
  await adminUpdateStudentStatus(reactivateCall.req, reactivateCall.res, reactivateCall.next);
  assert.equal(reactivateCall.getResult().statusCode, 200);
});

test("7. Admin skills management creates, prevents duplicates, and deletes skills; rejects invalid ObjectIds", async () => {
  const invalidCall = mockReqRes({ accountStatus: "suspended" }, { id: "not-an-object-id" });
  await adminUpdateStudentStatus(invalidCall.req, invalidCall.res, invalidCall.next);
  assert.ok(invalidCall.getResult().nextErr);

  const skillName = `Phase11 Test Skill ${Date.now()}`;
  const createCall = mockReqRes({
    name: skillName,
    category: "Technical",
    synonyms: ["P11 Skill"],
  });
  await adminCreateSkill(createCall.req, createCall.res, createCall.next);
  const createRes = createCall.getResult();
  assert.equal(createRes.statusCode, 201);
  const created = (createRes.jsonBody as { data: { _id: mongoose.Types.ObjectId } }).data;
  testSkillId = created._id;

  const dupCall = mockReqRes({ name: skillName, category: "Technical" });
  await adminCreateSkill(dupCall.req, dupCall.res, dupCall.next);
  assert.ok(dupCall.getResult().nextErr, "Expected duplicate skill error");

  const delCall = mockReqRes({}, { id: testSkillId.toString() });
  await adminDeleteSkill(delCall.req, delCall.res, delCall.next);
  assert.equal(delCall.getResult().statusCode, 200);
  testSkillId = undefined;
});
