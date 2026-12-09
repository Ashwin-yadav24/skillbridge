/**
 * Verified Official PMKVY & Skilling Opportunities Tests
 */

import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import dns from "node:dns";
import dotenv from "dotenv";
import mongoose from "mongoose";
import type { Request, Response, NextFunction } from "express";

dns.setServers(["8.8.8.8", "1.1.1.1"]);
dotenv.config({ path: path.join(__dirname, "../../.env") });

import app from "../app";
import { Opportunity } from "../models/Opportunity";
import { adminCreateOpportunity } from "../controllers/opportunityController";
import { importOpportunitiesFromBuffer } from "../services/opportunityImportService";
import { isApprovedOfficialPortalUrl } from "../config/officialPortals";

let server: http.Server;
let baseUrl: string;
const createdIds: mongoose.Types.ObjectId[] = [];

function mockReqRes(body: Record<string, unknown> = {}) {
  let statusCode = 200;
  let jsonBody: unknown;
  let nextErr: unknown;

  const req = {
    body,
    params: {},
    query: {},
    auth: { userId: "opp_test_admin" },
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

  return { req, res, next, getResult: () => ({ statusCode, jsonBody, nextErr }) };
}

before(async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI missing");
  await mongoose.connect(uri);

  server = app.listen(0);
  const addr = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  if (createdIds.length > 0) {
    await Opportunity.deleteMany({ _id: { $in: createdIds } });
  }
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  await mongoose.disconnect();
});

test("1. Seeded official opportunities use approved HTTPS URLs and valid PMKVY flags", async () => {
  const res = await fetch(`${baseUrl}/api/opportunities?limit=20`);
  assert.equal(res.status, 200);
  const json = (await res.json()) as {
    success: boolean;
    data: Array<{
      title: string;
      officialUrl: string;
      pmkvyAssociated: boolean;
      enrolmentStatus: string;
    }>;
  };
  assert.equal(json.success, true);
  assert.ok(json.data.length >= 6);

  for (const item of json.data) {
    assert.equal(isApprovedOfficialPortalUrl(item.officialUrl), true);
  }

  const pmkvyRes = await fetch(`${baseUrl}/api/opportunities?pmkvyAssociated=true`);
  const pmkvyJson = (await pmkvyRes.json()) as {
    data: Array<{ title: string; pmkvyAssociated: boolean }>;
  };
  assert.ok(pmkvyJson.data.length >= 4);
  for (const item of pmkvyJson.data) {
    assert.equal(item.pmkvyAssociated, true);
    assert.equal(item.title.includes("NAPS"), false);
  }
});

test("2. Search & filters work and existing /api/occupations remains operational", async () => {
  const searchRes = await fetch(`${baseUrl}/api/opportunities/search?search=KaushalVerse`);
  assert.equal(searchRes.status, 200);
  const searchJson = (await searchRes.json()) as { data: Array<{ title: string }> };
  assert.ok(searchJson.data.some((d) => d.title.includes("KaushalVerse")));

  const occRes = await fetch(`${baseUrl}/api/occupations?limit=5`);
  assert.equal(occRes.status, 200);
});

test("3. Expired opportunities are excluded from /api/opportunities/open and rejected if marked open", async () => {
  const expiredDoc = await Opportunity.create({
    title: "Test Expired Programme",
    slug: `test-expired-${Date.now()}`,
    sector: "IT-ITeS",
    officialSource: "Skill India Digital Hub (SIDH)",
    officialUrl: "https://www.skillindiadigital.gov.in/",
    enrolmentStatus: "open",
    applicationDeadline: new Date("2020-01-01T00:00:00Z"),
    verificationStatus: "expired",
    isActive: true,
  });
  createdIds.push(expiredDoc._id as mongoose.Types.ObjectId);

  const openRes = await fetch(`${baseUrl}/api/opportunities/open`);
  assert.equal(openRes.status, 200);
  const openJson = (await openRes.json()) as { data: Array<{ _id: string }> };
  assert.equal(
    openJson.data.some((d) => d._id === expiredDoc._id.toString()),
    false
  );

  const invalidExpired = mockReqRes({
    title: "Invalid Expired Open",
    sector: "IT-ITeS",
    officialSource: "SIDH",
    officialUrl: "https://www.skillindiadigital.gov.in/",
    enrolmentStatus: "open",
    applicationDeadline: "2020-01-01T00:00:00Z",
  });
  await adminCreateOpportunity(
    invalidExpired.req,
    invalidExpired.res,
    invalidExpired.next
  );
  assert.ok(invalidExpired.getResult().nextErr, "Expected error for expired open opportunity");
});

test("4. Invalid/unapproved URLs are rejected and duplicate qualificationId is prevented", async () => {
  const badUrl = mockReqRes({
    title: "Bad URL Test",
    sector: "IT-ITeS",
    officialSource: "Fake Blog",
    officialUrl: "https://unofficial-blog.example.com/pmkvy",
  });
  await adminCreateOpportunity(badUrl.req, badUrl.res, badUrl.next);
  assert.ok(badUrl.getResult().nextErr, "Expected error for unapproved URL");

  const qid = `TEST/QP/${Date.now()}`;
  const first = mockReqRes({
    title: "Unique Qual Test",
    sector: "IT-ITeS",
    qualificationId: qid,
    officialSource: "NCVET KaushalVerse NQR",
    officialUrl: "https://kaushalverse.ncvet.gov.in/homepage/repository",
  });
  await adminCreateOpportunity(first.req, first.res, first.next);
  assert.equal(first.getResult().statusCode, 201);
  const created = (first.getResult().jsonBody as { data: { _id: mongoose.Types.ObjectId } }).data;
  createdIds.push(created._id);

  const dup = mockReqRes({
    title: "Duplicate Qual Test",
    sector: "IT-ITeS",
    qualificationId: qid,
    officialSource: "NCVET KaushalVerse NQR",
    officialUrl: "https://kaushalverse.ncvet.gov.in/homepage/repository",
  });
  await adminCreateOpportunity(dup.req, dup.res, dup.next);
  assert.ok(dup.getResult().nextErr, "Expected duplicate qualificationId error");
});

test("5. Import service dry-run validates URLs and rejects invalid records", async () => {
  const sampleJson = JSON.stringify([
    {
      title: "Valid Dry-Run Programme",
      sector: "IT-ITeS",
      officialSource: "SIDH",
      officialUrl: "https://www.skillindiadigital.gov.in/",
      enrolmentStatus: "unknown",
    },
    {
      title: "Invalid URL Row",
      sector: "IT-ITeS",
      officialSource: "Blog",
      officialUrl: "http://insecure.example.com",
    },
  ]);

  const summary = await importOpportunitiesFromBuffer({
    buffer: Buffer.from(sampleJson, "utf8"),
    fileName: "opportunities.json",
    importedBy: "opp_test_admin",
    dryRun: true,
  });

  assert.equal(summary.dryRun, true);
  assert.equal(summary.totalRecords, 2);
  assert.equal(summary.insertedCount, 1);
  assert.equal(summary.failedCount, 1);
});

test("6. Admin opportunity endpoints require authentication (401)", async () => {
  const res = await fetch(`${baseUrl}/api/admin/opportunities`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Unauthorized" }),
  });
  assert.equal(res.status, 401);
});
