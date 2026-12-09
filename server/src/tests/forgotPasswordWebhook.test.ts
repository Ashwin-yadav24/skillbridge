/**
 * Forgot Password — Clerk Webhook (Svix) & Resend Email Template Tests
 */

import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";

type SvixModule = typeof import("svix", {
  with: { "resolution-mode": "import" },
});
const loadSvix = new Function("return import('svix')") as () => Promise<SvixModule>;

import app from "../app";
import { env } from "../config/env";
import { buildPasswordResetEmailHtml } from "../services/emailService";
import { resetWebhookDeduplicationForTest } from "../routes/webhooks";

let server: http.Server;
let baseUrl: string;
let originalWebhookSecret: string;

before(async () => {
  originalWebhookSecret = env.CLERK_WEBHOOK_SIGNING_SECRET;
  // Generate a random base64 Svix test secret at runtime (avoids hardcoded whsec_ literals)
  (env as { CLERK_WEBHOOK_SIGNING_SECRET: string }).CLERK_WEBHOOK_SIGNING_SECRET =
    `whsec_${crypto.randomBytes(24).toString("base64")}`;

  server = app.listen(0);
  const addr = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  (env as { CLERK_WEBHOOK_SIGNING_SECRET: string }).CLERK_WEBHOOK_SIGNING_SECRET =
    originalWebhookSecret;
  if (server) {
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("1. Password reset HTML email includes branding, greeting, code, and ignore note", () => {
  const html = buildPasswordResetEmailHtml({
    code: "482910",
    greetingName: "Ashwin",
  });
  assert.equal(html.includes("Skill"), true);
  assert.equal(html.includes("Bridge"), true);
  assert.equal(html.includes("Hi Ashwin,"), true);
  assert.equal(html.includes("482910"), true);
  assert.equal(html.includes("Reset your SkillBridge AI password"), true);
  assert.equal(html.includes("safely ignore this email"), true);
});

test("2. POST /api/webhooks/clerk rejects requests missing Svix headers with 400", async () => {
  const res = await fetch(`${baseUrl}/api/webhooks/clerk`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "email.created" }),
  });
  assert.equal(res.status, 400);
});

test("3. POST /api/webhooks/clerk rejects invalid Svix signatures with 400", async () => {
  const res = await fetch(`${baseUrl}/api/webhooks/clerk`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "svix-id": "msg_invalid_1",
      "svix-timestamp": String(Math.floor(Date.now() / 1000)),
      "svix-signature": "v1,invalid_signature_value",
    },
    body: JSON.stringify({ type: "email.created", data: {} }),
  });
  assert.equal(res.status, 400);
});

test("4. Valid signed Clerk email.created webhook deduplicates duplicate deliveries", async () => {
  resetWebhookDeduplicationForTest();

  const { Webhook } = await loadSvix();
  const wh = new Webhook(env.CLERK_WEBHOOK_SIGNING_SECRET);
  const payload = JSON.stringify({
    type: "email.created",
    data: {
      id: "email_dedupe_test_1",
      slug: "reset_password_code",
      to_email_address: "student@example.com",
      delivered_by_clerk: true, // prevents hitting live Resend API in unit test
      data: { otp_code: "654321", first_name: "Test" },
    },
  });

  const msgId = "msg_valid_1";
  const timestamp = new Date();
  const signature = wh.sign(msgId, timestamp, payload);
  const headers = {
    "Content-Type": "application/json",
    "svix-id": msgId,
    "svix-timestamp": String(Math.floor(timestamp.getTime() / 1000)),
    "svix-signature": signature,
  };

  const first = await fetch(`${baseUrl}/api/webhooks/clerk`, {
    method: "POST",
    headers,
    body: payload,
  });
  assert.equal(first.status, 200);
  const firstJson = (await first.json()) as { success: boolean; duplicate?: boolean };
  assert.equal(firstJson.success, true);
  assert.equal(firstJson.duplicate, undefined);

  const duplicate = await fetch(`${baseUrl}/api/webhooks/clerk`, {
    method: "POST",
    headers,
    body: payload,
  });
  assert.equal(duplicate.status, 200);
  const dupJson = (await duplicate.json()) as { success: boolean; duplicate?: boolean };
  assert.equal(dupJson.success, true);
  assert.equal(dupJson.duplicate, true);
});
