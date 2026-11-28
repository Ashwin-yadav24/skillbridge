/**
 * Phase 7 Unit Tests — Deterministic Skill-to-Course Recommendation Engine
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  recommendCoursesForGaps,
  type CourseCandidateInput,
  type GapCompetencyInput,
} from "../services/courseRecommendationEngine";

test("Course A covering 2 missing skills ranks higher than Course B covering 1", () => {
  const gaps: GapCompetencyInput[] = [
    {
      skillId: "1",
      skillName: "Spreadsheet operations",
      importanceWeight: 20,
      mandatory: true,
      matchStatus: "MISSING",
    },
    {
      skillId: "2",
      skillName: "Document management",
      importanceWeight: 15,
      mandatory: true,
      matchStatus: "MISSING",
    },
  ];

  const courses: CourseCandidateInput[] = [
    {
      courseId: "b",
      courseName: "Course B - Spreadsheets Only",
      slug: "course-b",
      sectorName: "IT",
      verificationStatus: "demo",
      pmkvyAssociated: false,
      skills: [{ skillName: "Spreadsheet operations", coverageLevel: "comprehensive" }],
    },
    {
      courseId: "a",
      courseName: "Course A - Office Suite",
      slug: "course-a",
      sectorName: "IT",
      verificationStatus: "demo",
      pmkvyAssociated: false,
      skills: [
        { skillName: "Spreadsheet operations", coverageLevel: "comprehensive" },
        { skillName: "Document management", coverageLevel: "comprehensive" },
      ],
    },
  ];

  const ranked = recommendCoursesForGaps(gaps, courses);
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].courseId, "a");
  assert.equal(ranked[0].relevanceScore, 100);
  assert.deepEqual(ranked[0].coveredMissingSkills, [
    "Spreadsheet operations",
    "Document management",
  ]);
  assert.equal(ranked[1].courseId, "b");
  assert.ok(ranked[0].relevanceScore > ranked[1].relevanceScore);
});

test("Handles partial competencies, synonym matching, and avoids title-only matching", () => {
  const gaps: GapCompetencyInput[] = [
    {
      skillId: "1",
      skillName: "Microsoft Excel",
      importanceWeight: 10,
      mandatory: true,
      matchStatus: "MISSING",
    },
    {
      skillId: "2",
      skillName: "JavaScript",
      importanceWeight: 10,
      mandatory: true,
      matchStatus: "PARTIAL",
    },
  ];

  const courses: CourseCandidateInput[] = [
    {
      courseId: "title-only",
      courseName: "JavaScript & Excel Masterclass", // title sounds similar, no skills mapped
      slug: "title-only",
      sectorName: "IT",
      verificationStatus: "demo",
      pmkvyAssociated: false,
      skills: [{ skillName: "Java", coverageLevel: "comprehensive" }], // Java != JavaScript
    },
    {
      courseId: "syn",
      courseName: "Office Analytics",
      slug: "office-analytics",
      sectorName: "IT",
      verificationStatus: "verified",
      pmkvyAssociated: true,
      skills: [
        { skillName: "MS Excel", coverageLevel: "comprehensive" }, // synonym!
        { skillName: "JS", coverageLevel: "intermediate" }, // synonym!
      ],
    },
  ];

  const ranked = recommendCoursesForGaps(gaps, courses);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].courseId, "syn");
  assert.deepEqual(ranked[0].coveredMissingSkills, ["Microsoft Excel"]);
  assert.deepEqual(ranked[0].coveredPartialSkills, ["JavaScript"]);
});
