/**
 * SkillBridge AI — Configurable Recommendation Scoring Service (Phase 8)
 *
 * Formula:
 *   Recommendation Score = (
 *     missingCoverageRatio   * weights.missingCoverage +
 *     partialCoverageRatio   * weights.partialCoverage +
 *     sectorAlignment        * weights.sectorAlignment +
 *     outcomeAlignment       * weights.outcomeAlignment +
 *     verificationFactor     * weights.verificationBonus
 *   ) * 100
 *
 * All weights sum to 1.00 and can be overridden per call or via config.
 */

import { roundScore } from "../config/scoringConfig";
import {
  isProtectedDistinctPair,
  normalizeSkillName,
  resolveCanonicalSkill,
  splitCompositeSkill,
} from "./skillNormalizer";

export interface RecommendationWeights {
  missingCoverage: number;
  partialCoverage: number;
  sectorAlignment: number;
  outcomeAlignment: number;
  verificationBonus: number;
}

export const DEFAULT_RECOMMENDATION_WEIGHTS: RecommendationWeights = {
  missingCoverage: 0.5,
  partialCoverage: 0.2,
  sectorAlignment: 0.15,
  outcomeAlignment: 0.1,
  verificationBonus: 0.05,
};

export const CAREER_SCORING_METHOD = "configurable-career-rec-v1" as const;

export interface GapSkillItem {
  skillName: string;
  importanceWeight: number;
  matchStatus: "MATCHED" | "PARTIAL" | "MISSING";
}

export interface ScoringCourseInput {
  courseId: string;
  courseName: string;
  slug: string;
  sectorName: string;
  verificationStatus: string;
  sourceName: string;
  pmkvyAssociated: boolean;
  eligibility?: string;
  learningOutcomes: string[];
  skills: Array<{ skillName: string; skillSynonyms?: string[] }>;
  skillsCoveredFallback: string[];
  centreReferences: Array<{
    centreId: string;
    centreName: string;
    city: string;
    state: string;
  }>;
}

export interface ScoredCourseResult {
  courseId: string;
  courseName: string;
  slug: string;
  sectorName: string;
  verificationStatus: string;
  sourceName: string;
  pmkvyAssociated: boolean;
  recommendationScore: number;
  skillsCovered: string[];
  skillsNotCovered: string[];
  reason: string;
  centreReferences: Array<{
    centreId: string;
    centreName: string;
    city: string;
    state: string;
  }>;
}

function skillMatches(
  gapSkillName: string,
  courseSkillName: string,
  synonyms: string[] = []
): boolean {
  if (isProtectedDistinctPair(gapSkillName, courseSkillName)) return false;

  const gNorm = normalizeSkillName(gapSkillName);
  const gCanon = resolveCanonicalSkill(gapSkillName, synonyms).canonical;
  const cNorm = normalizeSkillName(courseSkillName);
  const cCanon = resolveCanonicalSkill(courseSkillName, synonyms).canonical;

  if (gNorm === cNorm || gCanon === cCanon) return true;

  const gParts = splitCompositeSkill(gapSkillName);
  if (
    gParts.some(
      (p) =>
        !isProtectedDistinctPair(p, courseSkillName) &&
        resolveCanonicalSkill(p).canonical === cCanon
    )
  ) {
    return true;
  }

  const cParts = splitCompositeSkill(courseSkillName);
  if (
    cParts.some(
      (p) =>
        !isProtectedDistinctPair(gapSkillName, p) &&
        resolveCanonicalSkill(p).canonical === gCanon
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Deterministically score and rank candidate courses against a student's
 * skill-gap analysis and target occupation sector.
 */
export function scoreCoursesForCareer(
  gaps: GapSkillItem[],
  targetSectorName: string,
  courses: ScoringCourseInput[],
  weights: RecommendationWeights = DEFAULT_RECOMMENDATION_WEIGHTS
): ScoredCourseResult[] {
  const missing = gaps.filter((g) => g.matchStatus === "MISSING");
  const partial = gaps.filter((g) => g.matchStatus === "PARTIAL");

  if (missing.length === 0 && partial.length === 0) {
    return [];
  }

  const missingWeightTotal = missing.reduce(
    (sum, g) => sum + Math.max(0.1, g.importanceWeight || 1),
    0
  );
  const partialWeightTotal = partial.reduce(
    (sum, g) => sum + Math.max(0.1, g.importanceWeight || 1),
    0
  );

  const allGapNames = [...missing, ...partial].map((g) => g.skillName);
  const targetSectorNorm = normalizeSkillName(targetSectorName);

  const results: ScoredCourseResult[] = [];

  for (const course of courses) {
    const courseSkills =
      course.skills.length > 0
        ? course.skills
        : course.skillsCoveredFallback.map((name) => ({ skillName: name, skillSynonyms: [] }));

    if (courseSkills.length === 0) continue;

    const coveredMissing: string[] = [];
    const coveredPartial: string[] = [];
    let coveredMissingWeight = 0;
    let coveredPartialWeight = 0;

    for (const m of missing) {
      if (courseSkills.some((cs) => skillMatches(m.skillName, cs.skillName, cs.skillSynonyms))) {
        coveredMissing.push(m.skillName);
        coveredMissingWeight += Math.max(0.1, m.importanceWeight || 1);
      }
    }

    for (const p of partial) {
      if (courseSkills.some((cs) => skillMatches(p.skillName, cs.skillName, cs.skillSynonyms))) {
        coveredPartial.push(p.skillName);
        coveredPartialWeight += Math.max(0.1, p.importanceWeight || 1);
      }
    }

    const skillsCovered = [...coveredMissing, ...coveredPartial];
    if (skillsCovered.length === 0) continue;

    const skillsNotCovered = allGapNames.filter((n) => !skillsCovered.includes(n));

    const missingCoverageRatio =
      missingWeightTotal > 0 ? coveredMissingWeight / missingWeightTotal : 0;
    const partialCoverageRatio =
      partialWeightTotal > 0 ? coveredPartialWeight / partialWeightTotal : 0;

    const sectorAlignment =
      normalizeSkillName(course.sectorName) === targetSectorNorm ? 1.0 : 0.25;

    const outcomesText = normalizeSkillName(course.learningOutcomes.join(" "));
    const outcomeMatches = skillsCovered.filter((s) =>
      outcomesText.includes(normalizeSkillName(s).split(" ")[0] ?? "")
    ).length;
    const outcomeAlignment =
      course.learningOutcomes.length > 0
        ? Math.min(1.0, outcomeMatches / Math.max(1, skillsCovered.length))
        : 0.3;

    const verificationFactor =
      course.verificationStatus === "verified"
        ? 1.0
        : course.verificationStatus === "imported"
        ? 0.5
        : 0.0;

    const rawScore =
      (missingCoverageRatio * weights.missingCoverage +
        partialCoverageRatio * weights.partialCoverage +
        sectorAlignment * weights.sectorAlignment +
        outcomeAlignment * weights.outcomeAlignment +
        verificationFactor * weights.verificationBonus) *
      100;

    const recommendationScore = roundScore(rawScore);

    const reasonParts: string[] = [];
    if (coveredMissing.length > 0) {
      reasonParts.push(`Addresses ${coveredMissing.length} missing skill(s): ${coveredMissing.join(", ")}`);
    }
    if (coveredPartial.length > 0) {
      reasonParts.push(`Reinforces ${coveredPartial.length} partial skill(s): ${coveredPartial.join(", ")}`);
    }
    if (course.verificationStatus === "demo") {
      reasonParts.push("Demo course record");
    }

    results.push({
      courseId: course.courseId,
      courseName: course.courseName,
      slug: course.slug,
      sectorName: course.sectorName,
      verificationStatus: course.verificationStatus,
      sourceName: course.sourceName,
      pmkvyAssociated: course.pmkvyAssociated,
      recommendationScore,
      skillsCovered,
      skillsNotCovered,
      reason: `${reasonParts.join(". ")}.`,
      centreReferences: course.centreReferences,
    });
  }

  return results.sort((a, b) => {
    if (b.recommendationScore !== a.recommendationScore) {
      return b.recommendationScore - a.recommendationScore;
    }
    if (b.skillsCovered.length !== a.skillsCovered.length) {
      return b.skillsCovered.length - a.skillsCovered.length;
    }
    return a.courseName.localeCompare(b.courseName);
  });
}

