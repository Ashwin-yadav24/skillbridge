/**
 * Official Government Portal Redirection Integration Tests
 */

import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import dotenv from "dotenv";
import mongoose from "mongoose";
import type { Request, Response, NextFunction } from "express";

import app from "../app";
import {
  OFFICIAL_PORTALS,
  isApprovedOfficialPortalUrl,
} from "../config/officialPortals";
import { selectOfficialPortalForCourse } from "../services/portalSelectionService";
import { adminUpdateCoursePortalLink } from "../controllers/adminCourseCentreController";
import { Sector } from "../models/Sector";
import { Course } from "../models/Course";

dotenv.config({ path: path.join(__dirname, "../../.env") });

let server: http.Server;
let baseUrl: string;
let testSectorId: mongoose.Types.ObjectId | undefined;
let testCourseId: mongoose.Types.ObjectId | undefined;

function mockReqRes(body: Record<string, unknown>, params: Record<string, string>) {
  let statusCode = 200;
  let jsonBody: unknown;
  let nextErr: unknown;

  const req = {
    body,
    params,
    auth: { userId: "portal_test_admin" },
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

  const sector = await Sector.create({
    name: `Portal Test Sector ${Date.now()}`,
    slug: `portal-test-sector-${Date.now()}`,
    isActive: true,
  });
  testSectorId = sector._id as mongoose.Types.ObjectId;

  const course = await Course.create({
    courseName: "Portal Redirection Test Course",
    slug: `portal-test-course-${Date.now()}`,
    sector: testSectorId,
    qualificationCode: "SSC/Q0501",
    verificationStatus: "demo",
    sourceInformation: { name: "Demo Dataset" },
    isActive: true,
  });
  testCourseId = course._id as mongoose.Types.ObjectId;
});

after(async () => {
  if (testCourseId) await Course.deleteOne({ _id: testCourseId });
  if (testSectorId) await Sector.deleteOne({ _id: testSectorId });
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  await mongoose.disconnect();
});

test("1. Centralized official portals use KaushalVerse (not old nqr.gov.in)", () => {
  assert.equal(OFFICIAL_PORTALS.SIDH.url, "https://www.skillindiadigital.gov.in/");
  assert.equal(
    OFFICIAL_PORTALS.NQR.url,
    "https://kaushalverse.ncvet.gov.in/homepage/repository"
  );
  assert.equal(OFFICIAL_PORTALS.NSDC.url, "https://nsdcindia.org/");
  assert.equal(OFFICIAL_PORTALS.NQR.url.includes("nqr.gov.in"), false);
});

test("2. Approved official portal URL validation enforces HTTPS & approved domains", () => {
  assert.equal(
    isApprovedOfficialPortalUrl("https://www.skillindiadigital.gov.in/courses"),
    true
  );
  assert.equal(
    isApprovedOfficialPortalUrl("https://kaushalverse.ncvet.gov.in/homepage/repository"),
    true
  );
  assert.equal(isApprovedOfficialPortalUrl("https://nsdcindia.org/training"), true);

  assert.equal(isApprovedOfficialPortalUrl("http://www.skillindiadigital.gov.in/"), false);
  assert.equal(isApprovedOfficialPortalUrl("https://evil-domain.example.com/"), false);
  assert.equal(isApprovedOfficialPortalUrl("not-a-valid-url"), false);
});

test("3. Smart portal selection prioritizes verified direct SIDH and NQR links", () => {
  const directSidh = selectOfficialPortalForCourse({
    externalPortalType: "SIDH",
    externalLinkVerified: true,
    externalPortalUrl: "https://www.skillindiadigital.gov.in/courses/detail/123",
    verificationStatus: "verified",
  });
  assert.equal(directSidh.portalType, "SIDH");
  assert.equal(directSidh.isDirectVerifiedLink, true);
  assert.equal(
    directSidh.portalUrl,
    "https://www.skillindiadigital.gov.in/courses/detail/123"
  );

  const directNqr = selectOfficialPortalForCourse({
    externalPortalType: "NQR",
    externalLinkVerified: true,
    externalPortalUrl: "https://kaushalverse.ncvet.gov.in/homepage/repository",
    verificationStatus: "verified",
  });
  assert.equal(directNqr.portalType, "NQR");
  assert.equal(directNqr.isDirectVerifiedLink, true);
});

test("4. Fallback portal selection handles demo courses, qualification codes, and unapproved URLs", () => {
  const demoWithQual = selectOfficialPortalForCourse({
    verificationStatus: "demo",
    qualificationCode: "SSC/Q0501",
    externalLinkVerified: false,
  });
  assert.equal(demoWithQual.portalType, "NQR");
  assert.equal(demoWithQual.isDirectVerifiedLink, false);
  assert.equal(
    demoWithQual.helperNotice,
    "Demo course — Visit the official portal to check current availability."
  );

  const genericSidh = selectOfficialPortalForCourse({
    verificationStatus: "imported",
    externalLinkVerified: false,
  });
  assert.equal(genericSidh.portalType, "SIDH");
  assert.equal(genericSidh.portalUrl, OFFICIAL_PORTALS.SIDH.url);
  assert.equal(
    genericSidh.helperNotice,
    "Search for this course on the official portal."
  );

  const unapprovedUrl = selectOfficialPortalForCourse({
    verificationStatus: "verified",
    externalLinkVerified: true,
    externalPortalUrl: "https://untrusted-site.example.org/course",
  });
  assert.equal(unapprovedUrl.isDirectVerifiedLink, false);
  assert.equal(unapprovedUrl.portalUrl, OFFICIAL_PORTALS.SIDH.url);
});

test("5. GET /api/courses/portals returns centralized portals and course detail includes resolvedPortal", async () => {
  const portalsRes = await fetch(`${baseUrl}/api/courses/portals`);
  assert.equal(portalsRes.status, 200);
  const portalsJson = (await portalsRes.json()) as {
    success: boolean;
    data: Array<{ type: string; url: string }>;
  };
  assert.equal(portalsJson.success, true);
  assert.equal(portalsJson.data.length, 3);

  const courseRes = await fetch(`${baseUrl}/api/courses/${testCourseId!.toString()}`);
  assert.equal(courseRes.status, 200);
  const courseJson = (await courseRes.json()) as {
    success: boolean;
    data: { resolvedPortal?: { portalType: string; portalUrl: string; helperNotice: string } };
  };
  assert.equal(courseJson.success, true);
  assert.equal(courseJson.data.resolvedPortal?.portalType, "NQR");
  assert.equal(
    courseJson.data.resolvedPortal?.helperNotice,
    "Demo course — Visit the official portal to check current availability."
  );
});

test("6. PATCH /api/admin/courses/:id/portal requires authentication", async () => {
  const res = await fetch(`${baseUrl}/api/admin/courses/${testCourseId!.toString()}/portal`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      externalPortalType: "SIDH",
      externalPortalUrl: "https://www.skillindiadigital.gov.in/",
      externalLinkVerified: true,
    }),
  });
  assert.equal(res.status, 401);
});

test("7. Admin portal link controller validates approved HTTPS domains and records verification timestamp", async () => {
  const invalidCall = mockReqRes(
    {
      externalPortalType: "SIDH",
      externalPortalUrl: "https://invalid-portal.example.com/fake",
      externalLinkVerified: true,
    },
    { id: testCourseId!.toString() }
  );
  await adminUpdateCoursePortalLink(invalidCall.req, invalidCall.res, invalidCall.next);
  const invalidRes = invalidCall.getResult();
  assert.ok(invalidRes.nextErr, "Expected error for unapproved portal domain");

  const validCall = mockReqRes(
    {
      externalPortalType: "SIDH",
      externalPortalName: "Skill India Digital Hub",
      externalPortalUrl: "https://www.skillindiadigital.gov.in/courses",
      externalLinkVerified: true,
    },
    { id: testCourseId!.toString() }
  );
  await adminUpdateCoursePortalLink(validCall.req, validCall.res, validCall.next);
  const validRes = validCall.getResult();
  assert.equal(validRes.nextErr, undefined);
  assert.equal(validRes.statusCode, 200);

  const updated = await Course.findById(testCourseId).lean();
  assert.equal(updated?.externalPortalType, "SIDH");
  assert.equal(updated?.externalLinkVerified, true);
  assert.ok(updated?.externalLinkLastVerifiedAt);
});
