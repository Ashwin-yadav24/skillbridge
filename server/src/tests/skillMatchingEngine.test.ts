/**
 * Phase 6 Unit Tests — Skill Normalization & Deterministic Matching Engine
 * Covers test cases 1–11 from the Phase 6 specification.
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeSkillName,
  resolveCanonicalSkill,
  isProtectedDistinctPair,
} from "../services/skillNormalizer";
import {
  evaluateSkillGap,
  sanitizeWeight,
  type OccupationCompetencyInput,
  type ResumeSkillInput,
} from "../services/skillMatchingEngine";

function makeComp(
  overrides: Partial<OccupationCompetencyInput> & { skillName: string }
): OccupationCompetencyInput {
  return {
    skillId: "507f1f77bcf86cd799439011",
    skillCategory: "General",
    importanceWeight: 1,
    mandatory: true,
    proficiencyExpectation: "intermediate",
    ...overrides,
  };
}

test("1. Exact skill matching with evidence produces MATCHED (1.0)", () => {
  const resume: ResumeSkillInput[] = [
    { name: "SQL", evidence: "Wrote PostgreSQL queries for analytics dashboard" },
  ];
  const comps = [makeComp({ skillName: "SQL", importanceWeight: 20 })];

  const out = evaluateSkillGap(resume, comps);
  assert.equal(out.matchedCount, 1);
  assert.equal(out.competencyResults[0].matchStatus, "MATCHED");
  assert.equal(out.competencyResults[0].matchValue, 1.0);
  assert.equal(out.competencyResults[0].matchingMethod, "exact");
  assert.equal(out.overallMatchScore, 100);
});

test("2. Case-insensitive and whitespace/punctuation-insensitive matching", () => {
  assert.equal(normalizeSkillName("  Node.js  "), "node.js");
  const resume: ResumeSkillInput[] = [
    { name: "  rEaCt.Js ", evidence: "Built SPA in React.js" },
  ];
  const comps = [makeComp({ skillName: "React.js", importanceWeight: 10 })];

  const out = evaluateSkillGap(resume, comps);
  assert.equal(out.competencyResults[0].matchStatus, "MATCHED");
  assert.equal(out.overallMatchScore, 100);
});

test("3. Synonym matching maps MS Excel and Microsoft Excel to same canonical skill", () => {
  const a = resolveCanonicalSkill("MS Excel");
  const b = resolveCanonicalSkill("Microsoft Excel");
  assert.equal(a.canonical, b.canonical);

  const resume: ResumeSkillInput[] = [
    { name: "MS Excel", evidence: "Created pivot tables and VLOOKUP reports" },
  ];
  const comps = [makeComp({ skillName: "Microsoft Excel", importanceWeight: 20 })];

  const out = evaluateSkillGap(resume, comps);
  assert.equal(out.competencyResults[0].matchStatus, "MATCHED");
  assert.equal(out.competencyResults[0].matchingMethod, "synonym");
  assert.equal(out.competencyResults[0].matchedResumeSkill, "MS Excel");
});

test("4. Java versus JavaScript remain strictly separate skills", () => {
  assert.equal(isProtectedDistinctPair("Java", "JavaScript"), true);
  assert.notEqual(
    resolveCanonicalSkill("Java").canonical,
    resolveCanonicalSkill("JavaScript").canonical
  );

  const resume: ResumeSkillInput[] = [
    { name: "Java", evidence: "Built Spring Boot microservices in Java" },
  ];
  const comps = [makeComp({ skillName: "JavaScript", importanceWeight: 25 })];

  const out = evaluateSkillGap(resume, comps);
  assert.equal(out.competencyResults[0].matchStatus, "MISSING");
  assert.equal(out.competencyResults[0].matchValue, 0);
  assert.equal(out.overallMatchScore, 0);
});

test("5. Matched competency classification requires supporting evidence", () => {
  const resume: ResumeSkillInput[] = [
    { name: "Docker", evidence: "Containerized Express API with Docker" },
  ];
  const comps = [makeComp({ skillName: "Docker", importanceWeight: 10 })];

  const out = evaluateSkillGap(resume, comps);
  assert.equal(out.competencyResults[0].matchStatus, "MATCHED");
  assert.equal(out.competencyResults[0].resumeEvidence, "Containerized Express API with Docker");
});

test("6. Partial competency classification (name without evidence OR partial composite coverage)", () => {
  const resume: ResumeSkillInput[] = [
    { name: "Docker", evidence: "" }, // no evidence -> PARTIAL
    { name: "HTML5", evidence: "Built semantic HTML5 pages" }, // partial of "HTML5 & CSS3"
  ];
  const comps = [
    makeComp({ skillId: "507f1f77bcf86cd799439011", skillName: "Docker", importanceWeight: 10 }),
    makeComp({ skillId: "507f1f77bcf86cd799439012", skillName: "HTML5 & CSS3", importanceWeight: 10 }),
  ];

  const out = evaluateSkillGap(resume, comps);
  assert.equal(out.partialCount, 2);
  assert.equal(out.competencyResults[0].matchStatus, "PARTIAL");
  assert.equal(out.competencyResults[0].matchValue, 0.5);
  assert.equal(out.competencyResults[1].matchStatus, "PARTIAL");
  assert.equal(out.competencyResults[1].matchValue, 0.5);
  assert.equal(out.overallMatchScore, 50);
});

test("7. Missing competency classification when no evidence exists", () => {
  const resume: ResumeSkillInput[] = [
    { name: "Python", evidence: "Data scripts in Python" },
  ];
  const comps = [makeComp({ skillName: "Kubernetes", importanceWeight: 15 })];

  const out = evaluateSkillGap(resume, comps);
  assert.equal(out.missingCount, 1);
  assert.equal(out.competencyResults[0].matchStatus, "MISSING");
  assert.equal(out.competencyResults[0].matchValue, 0);
  assert.equal(out.competencyResults[0].matchingMethod, "none");
});

test("8. Weighted score calculation matches specification example", () => {
  // Example from Phase 6 spec:
  // Weights: 15, 25, 20, 15, 25 (sum = 100)
  // Match values: 1.0, 0.5, 1.0, 0.5, 0.0
  // Sum = 15*1 + 25*0.5 + 20*1 + 15*0.5 + 25*0 = 15 + 12.5 + 20 + 7.5 + 0 = 55%
  const resume: ResumeSkillInput[] = [
    { name: "Computer fundamentals", evidence: "IT diploma coursework" },
    { name: "Data entry", evidence: "" }, // no evidence -> 0.5
    { name: "Spreadsheet operations", evidence: "Excel reporting" },
    { name: "Document", evidence: "Created Word docs" }, // partial overlap with Document management -> 0.5
  ];
  const comps: OccupationCompetencyInput[] = [
    makeComp({ skillId: "507f1f77bcf86cd799439001", skillName: "Computer fundamentals", importanceWeight: 15 }),
    makeComp({ skillId: "507f1f77bcf86cd799439002", skillName: "Data entry", importanceWeight: 25 }),
    makeComp({ skillId: "507f1f77bcf86cd799439003", skillName: "Spreadsheet operations", importanceWeight: 20 }),
    makeComp({ skillId: "507f1f77bcf86cd799439004", skillName: "Document management", importanceWeight: 15 }),
    makeComp({ skillId: "507f1f77bcf86cd799439005", skillName: "Data confidentiality", importanceWeight: 25 }),
  ];

  const out = evaluateSkillGap(resume, comps);
  assert.equal(out.totalWeight, 100);
  assert.equal(out.weightedScoreSum, 55);
  assert.equal(out.overallMatchScore, 55);
  assert.equal(out.matchedCount, 2);
  assert.equal(out.partialCount, 2);
  assert.equal(out.missingCount, 1);
});

test("9. Zero-weight and invalid-weight handling prevents NaN or division by zero", () => {
  assert.equal(sanitizeWeight(-5), 0);
  assert.equal(sanitizeWeight(Number.NaN), 0);
  assert.equal(sanitizeWeight(0), 0);
  assert.equal(sanitizeWeight(undefined), 1.0);

  const resume: ResumeSkillInput[] = [{ name: "SQL", evidence: "SQL queries" }];
  const comps = [
    makeComp({ skillId: "507f1f77bcf86cd799439001", skillName: "SQL", importanceWeight: 0 }),
    makeComp({ skillId: "507f1f77bcf86cd799439002", skillName: "Git", importanceWeight: -10 }),
  ];

  const out = evaluateSkillGap(resume, comps);
  assert.equal(out.totalWeight, 0);
  assert.equal(out.overallMatchScore, 0);
  assert.ok(Number.isFinite(out.overallMatchScore));
});

test("10. Empty resume skill list yields 0% score and all MISSING", () => {
  const comps = [
    makeComp({ skillId: "507f1f77bcf86cd799439001", skillName: "SQL", importanceWeight: 10 }),
    makeComp({ skillId: "507f1f77bcf86cd799439002", skillName: "Git", importanceWeight: 10 }),
  ];
  const out = evaluateSkillGap([], comps);
  assert.equal(out.overallMatchScore, 0);
  assert.equal(out.missingCount, 2);
  assert.equal(out.matchedCount, 0);
});

test("11. Empty occupation competency list yields 0% score safely", () => {
  const resume: ResumeSkillInput[] = [{ name: "SQL", evidence: "SQL queries" }];
  const out = evaluateSkillGap(resume, []);
  assert.equal(out.overallMatchScore, 0);
  assert.equal(out.totalCompetencies, 0);
});
