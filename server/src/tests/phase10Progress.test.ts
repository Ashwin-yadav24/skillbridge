/**
 * Phase 10 Unit Tests — Historical Analysis Comparison Logic
 */

import test from "node:test";
import assert from "node:assert/strict";
import { compareAnalyses } from "../services/progressService";

test("compareAnalyses computes score difference, newly matched, improved, and still-missing skills", () => {
  const previous = {
    _id: "prev-1",
    occupationId: "occ-1",
    overallMatchScore: 30,
    totalCompetencies: 3,
    matchedCount: 0,
    partialCount: 1,
    missingCount: 2,
    scoringMethod: "project-weighted-v1",
    analyzedAt: new Date("2026-12-01T10:00:00Z"),
    occupationSnapshot: { title: "Data Analyst" },
    competencyResults: [
      { skillName: "SQL", matchStatus: "MISSING" as const },
      { skillName: "Python", matchStatus: "PARTIAL" as const },
      { skillName: "Statistics", matchStatus: "MISSING" as const },
    ],
  };

  const current = {
    _id: "curr-2",
    occupationId: "occ-1",
    overallMatchScore: 65,
    totalCompetencies: 3,
    matchedCount: 1,
    partialCount: 1,
    missingCount: 1,
    scoringMethod: "project-weighted-v1",
    analyzedAt: new Date("2026-12-09T10:00:00Z"),
    occupationSnapshot: { title: "Data Analyst" },
    competencyResults: [
      { skillName: "SQL", matchStatus: "PARTIAL" as const }, // improved: MISSING -> PARTIAL
      { skillName: "Python", matchStatus: "MATCHED" as const }, // newly matched: PARTIAL -> MATCHED
      { skillName: "Statistics", matchStatus: "MISSING" as const }, // still missing
    ],
  };

  const result = compareAnalyses([current, previous]);
  assert.ok(result);
  assert.equal(result.previousScore, 30);
  assert.equal(result.currentScore, 65);
  assert.equal(result.scoreDifference, 35);
  assert.deepEqual(result.newlyMatchedSkills, ["Python"]);
  assert.deepEqual(result.improvedSkills, ["SQL"]);
  assert.deepEqual(result.stillMissingSkills, ["Statistics"]);
  assert.equal(result.scoringMethodChanged, false);
  assert.equal(result.catalogueCompetenciesChanged, false);
  assert.equal(result.history.length, 2);
});
