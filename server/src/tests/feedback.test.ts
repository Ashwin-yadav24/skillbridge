/**
 * Feedback Submission & Resend Direct Email Notification Tests
 */

import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import dns from "node:dns";
import dotenv from "dotenv";
import mongoose from "mongoose";

dns.setServers(["8.8.8.8", "1.1.1.1"]);
dotenv.config({ path: path.join(__dirname, "../../.env") });

import app from "../app";
import { env } from "../config/env";
import { Feedback } from "../models/Feedback";
import {
  buildFeedbackNotificationEmailHtml,
  buildFeedbackNotificationText,
  escapeHtml,
} from "../services/emailService";

let server: http.Server;
let baseUrl: string;
const createdIds: mongoose.Types.ObjectId[] = [];
let dbConnected = false;

before(async () => {
  if (env.MONGODB_URI) {
    try {
      await mongoose.connect(env.MONGODB_URI);
      dbConnected = true;
    } catch {
      dbConnected = false;
    }
  }

  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (addr && typeof addr === "object") {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  if (dbConnected && createdIds.length > 0) {
    await Feedback.deleteMany({ _id: { $in: createdIds } });
  }
  if (dbConnected) {
    await mongoose.disconnect();
  }
  if (server) {
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("1. escapeHtml and feedback email builders safely escape HTML and include all fields", () => {
  assert.equal(
    escapeHtml(`<script>alert("xss")</script> & 'test'`),
    "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;"
  );

  const submittedAt = new Date("2026-12-09T17:00:00Z");
  const html = buildFeedbackNotificationEmailHtml({
    name: "Aarav <Admin>",
    email: "aarav@example.com",
    category: "Bug Report",
    rating: 4,
    message: "Line 1\n<script>bad()</script>",
    submittedAt,
    userId: "user_123",
  });

  assert.ok(html.includes("Skill<span style=\"color:#0878F9;\">Bridge</span> AI"));
  assert.ok(html.includes("Aarav &lt;Admin&gt;"));
  assert.ok(html.includes("aarav@example.com"));
  assert.ok(html.includes("Bug Report"));
  assert.ok(html.includes("4/5"));
  assert.ok(html.includes("user_123"));
  assert.ok(!html.includes("<script>bad()</script>"));

  const text = buildFeedbackNotificationText({
    name: "Aarav",
    email: "aarav@example.com",
    category: "Feature Request",
    rating: 5,
    message: "Great platform!",
    submittedAt,
  });
  assert.ok(text.includes("Student Name : Aarav"));
  assert.ok(text.includes("Rating       : 5/5"));
  assert.ok(text.includes("Great platform!"));
});

test("2. POST /api/feedback validates required fields and honeypot", async () => {
  const invalidRes = await fetch(`${baseUrl}/api/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "A",
      email: "not-an-email",
      category: "InvalidCat",
      rating: 7,
      message: "short",
    }),
  });
  assert.equal(invalidRes.status, 400);

  const spamRes = await fetch(`${baseUrl}/api/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Bot User",
      email: "bot@example.com",
      category: "General Feedback",
      rating: 5,
      message: "This is a spam submission with honeypot filled.",
      website: "https://spam.example.com",
    }),
  });
  assert.equal(spamRes.status, 400);
});

test("3. GET /api/feedback requires admin authentication", async () => {
  const res = await fetch(`${baseUrl}/api/feedback`);
  assert.equal(res.status, 401);
});

test("4. POST /api/feedback persists submission even when email delivery fails", async (t) => {
  if (!dbConnected) {
    t.skip("MongoDB connection unavailable");
    return;
  }

  const origFrom = env.FEEDBACK_FROM_EMAIL;
  const origResendFrom = env.RESEND_FROM_EMAIL;
  (env as { FEEDBACK_FROM_EMAIL: string }).FEEDBACK_FROM_EMAIL = "";
  (env as { RESEND_FROM_EMAIL: string }).RESEND_FROM_EMAIL = "";

  try {
    const res = await fetch(`${baseUrl}/api/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Test Student",
        email: "student@example.com",
        category: "General Feedback",
        rating: 5,
        message: "Testing that feedback is persisted even if Resend fails.",
      }),
    });
    assert.equal(res.status, 502);
    const body = (await res.json()) as {
      success: boolean;
      saved: boolean;
      data: { id: string; emailStatus: string };
    };
    assert.equal(body.success, false);
    assert.equal(body.saved, true);
    assert.equal(body.data.emailStatus, "failed");

    const doc = await Feedback.findById(body.data.id);
    assert.ok(doc, "Feedback document must be saved in MongoDB");
    assert.equal(doc.emailStatus, "failed");
    createdIds.push(doc._id as mongoose.Types.ObjectId);
  } finally {
    (env as { FEEDBACK_FROM_EMAIL: string }).FEEDBACK_FROM_EMAIL = origFrom;
    (env as { RESEND_FROM_EMAIL: string }).RESEND_FROM_EMAIL = origResendFrom;
  }
});
