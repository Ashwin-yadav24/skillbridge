/**
 * Phase 8 Unit Tests — Configurable Recommendation Scoring, AI Fallback & Roadmap Generation
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  scoreCoursesForCareer,
  type GapSkillItem,
  type ScoringCourseInput,
} from "../services/recommendationScoringService";
import { generatePersonalizedRoadmap } from "../services/roadmapService";

test("Recommendation scoring ranks higher missing-skill coverage and verified sector alignment first", () => {
  const gaps: GapSkillItem[] = [
    { skillName: "SQL", importanceWeight: 0.9, matchStatus: "MISSING" },
    { skillName: "Python", importanceWeight: 0.9, matchStatus: "MISSING" },
    { skillName: "Git", importanceWeight: 0.5, matchStatus: "PARTIAL" },
  ];

  const courses: ScoringCourseInput[] = [
    {
      courseId: "507f1f77bcf86cd799439001",
      courseName: "SQL Only",
      slug: "sql-only",
      sectorName: "IT-ITeS",
      verificationStatus: "demo",
      sourceName: "Demo",
      pmkvyAssociated: false,
      learningOutcomes: ["Write SQL queries"],
      skills: [{ skillName: "SQL" }],
      skillsCoveredFallback: [],
      centreReferences: [],
    },
    {
      courseId: "507f1f77bcf86cd799439002",
      courseName: "Python & SQL Pro",
      slug: "python-sql-pro",
      sectorName: "IT-ITeS",
      verificationStatus: "verified",
      sourceName: "NQR",
      pmkvyAssociated: true,
      learningOutcomes: ["Analyze data with Python and SQL"],
      skills: [{ skillName: "Python" }, { skillName: "SQL" }, { skillName: "Git" }],
      skillsCoveredFallback: [],
      centreReferences: [],
    },
  ];

  const ranked = scoreCoursesForCareer(gaps, "IT-ITeS", courses);
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].courseId, "507f1f77bcf86cd799439002");
  assert.deepEqual(ranked[0].skillsCovered, ["SQL", "Python", "Git"]);
  assert.deepEqual(ranked[0].skillsNotCovered, []);
  assert.deepEqual(ranked[1].skillsNotCovered, ["Python", "Git"]);
  assert.ok(ranked[0].recommendationScore > ranked[1].recommendationScore);
});

test("Roadmap generation falls back gracefully when Gemini fails (503 / timeout)", async () => {
  const result = await generatePersonalizedRoadmap(
    {
      occupationTitle: "Data Analyst",
      careerGoal: "Become a Data Analyst",
      currentMatchScore: 45,
      matchedSkills: ["Excel"],
      partialSkills: ["Statistics"],
      missingSkills: ["SQL", "Python"],
      recommendedCourses: [],
    },
    async () => {
      throw new Error("503 UNAVAILABLE");
    }
  );

  assert.equal(result.generatedBy, "deterministic-fallback");
  assert.equal(result.stages.length, 5);
  assert.ok(result.stages[1].skills.includes("SQL"));
  assert.ok(result.estimatedDuration.includes("estimate"));
});

test("Roadmap generation rejects invalid Gemini schema and falls back safely without inventing course IDs", async () => {
  const result = await generatePersonalizedRoadmap(
    {
      occupationTitle: "Full Stack Developer",
      careerGoal: "Full Stack Role",
      currentMatchScore: 50,
      matchedSkills: ["HTML5"],
      partialSkills: ["React.js"],
      missingSkills: ["Node.js"],
      recommendedCourses: [
        {
          courseId: "507f1f77bcf86cd799439011",
          courseName: "Node.js Bootcamp",
          slug: "node-bootcamp",
          sectorName: "IT-ITeS",
          verificationStatus: "demo",
          sourceName: "Demo",
          pmkvyAssociated: false,
          recommendationScore: 80,
          skillsCovered: ["Node.js"],
          skillsNotCovered: [],
          reason: "Covers Node.js",
          centreReferences: [],
        },
      ],
    },
    async () => ({ invalid: "payload" })
  );

  assert.equal(result.generatedBy, "deterministic-fallback");
  assert.equal(result.stages.length, 5);
  assert.equal(
    result.stages[2].recommendedCourses[0].courseId.toString(),
    "507f1f77bcf86cd799439011"
  );
});

test("Roadmap generation validates valid Gemini output and ignores out-of-range courseIndexes", async () => {
  const result = await generatePersonalizedRoadmap(
    {
      occupationTitle: "Data Analyst",
      careerGoal: "Data Analyst",
      currentMatchScore: 60,
      matchedSkills: ["Excel"],
      partialSkills: [],
      missingSkills: ["SQL"],
      recommendedCourses: [
        {
          courseId: "507f1f77bcf86cd799439022",
          courseName: "SQL Fundamentals",
          slug: "sql-fundamentals",
          sectorName: "IT-ITeS",
          verificationStatus: "verified",
          sourceName: "NQR",
          pmkvyAssociated: true,
          recommendationScore: 90,
          skillsCovered: ["SQL"],
          skillsNotCovered: [],
          reason: "Covers SQL",
          centreReferences: [],
        },
      ],
    },
    async () => ({
      estimatedDuration: "8-10 weeks (estimate)",
      completionCriteria: "Complete SQL course and capstone",
      stages: [
        {
          stageNumber: 1,
          title: "SQL Foundations",
          description: "Learn relational queries",
          skills: ["SQL"],
          courseIndexes: [0, 99], // 99 is out of range and must be ignored
          practicalTasks: ["Write 20 SQL queries"],
          milestones: ["SQL basics complete"],
          estimatedDuration: "3 weeks (estimate)",
        },
        {
          stageNumber: 2,
          title: "Applied Queries",
          description: "Joins and aggregations",
          skills: ["SQL"],
          courseIndexes: [],
          practicalTasks: ["Analyze sample dataset"],
          milestones: ["Dataset report complete"],
          estimatedDuration: "3 weeks (estimate)",
        },
        {
          stageNumber: 3,
          title: "Interview Prep",
          description: "Mock SQL interviews",
          skills: ["SQL"],
          courseIndexes: [],
          practicalTasks: ["Complete 2 mock interviews"],
          milestones: ["Interview ready"],
          estimatedDuration: "2 weeks (estimate)",
        },
      ],
    })
  );

  assert.equal(result.generatedBy, "gemini+deterministic");
  assert.equal(result.stages.length, 3);
  assert.equal(result.stages[0].recommendedCourses.length, 1);
  assert.equal(
    result.stages[0].recommendedCourses[0].courseId.toString(),
    "507f1f77bcf86cd799439022"
  );
});
