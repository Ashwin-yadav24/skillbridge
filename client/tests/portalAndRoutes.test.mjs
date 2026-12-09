/**
 * Frontend Route & Official Portal Config Verification Tests
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const CLIENT_ROOT = path.resolve(import.meta.dirname, "..");

test("1. All core & admin App Router pages exist", () => {
  const requiredPages = [
    "app/page.tsx",
    "app/sign-in/page.tsx",
    "app/sign-up/page.tsx",
    "app/forgot-password/page.tsx",
    "app/(dashboard)/dashboard/page.tsx",
    "app/(dashboard)/resume/page.tsx",
    "app/(dashboard)/opportunities/page.tsx",
    "app/(dashboard)/opportunities/[id]/page.tsx",
    "app/(dashboard)/skill-analysis/page.tsx",
    "app/(dashboard)/courses/page.tsx",
    "app/(dashboard)/courses/[id]/page.tsx",
    "app/(dashboard)/centres/page.tsx",
    "app/(dashboard)/centres/[id]/page.tsx",
    "app/(dashboard)/roadmap/page.tsx",
    "app/(dashboard)/assistant/page.tsx",
    "app/(dashboard)/progress/page.tsx",
    "app/(dashboard)/admin/page.tsx",
    "app/(dashboard)/admin/students/page.tsx",
    "app/(dashboard)/admin/occupations/page.tsx",
    "app/(dashboard)/admin/skills/page.tsx",
    "app/(dashboard)/admin/courses/page.tsx",
    "app/(dashboard)/admin/centres/page.tsx",
    "app/(dashboard)/admin/knowledge/page.tsx",
  ];

  for (const rel of requiredPages) {
    const full = path.join(CLIENT_ROOT, rel);
    assert.equal(fs.existsSync(full), true, `Missing required frontend page: ${rel}`);
  }
});

test("2. Official portal config uses KaushalVerse, SIDH, and NSDC HTTPS URLs", () => {
  const content = fs.readFileSync(
    path.join(CLIENT_ROOT, "lib/official-portals.ts"),
    "utf8"
  );
  assert.equal(content.includes("https://www.skillindiadigital.gov.in/"), true);
  assert.equal(
    content.includes("https://kaushalverse.ncvet.gov.in/homepage/repository"),
    true
  );
  assert.equal(content.includes("https://nsdcindia.org/"), true);
  assert.equal(content.includes("https://nqr.gov.in"), false);
});

test("3. Course and occupation pages do not contain fake Apply/Enroll Now buttons", () => {
  const coursesPage = fs.readFileSync(
    path.join(CLIENT_ROOT, "app/(dashboard)/courses/page.tsx"),
    "utf8"
  );
  assert.equal(coursesPage.includes("Visit Official Portal"), true);
  assert.equal(coursesPage.includes('rel="noopener noreferrer"'), true);
  assert.equal(/Enroll Now|Apply Now/i.test(coursesPage), false);
});
