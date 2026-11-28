/**
 * SkillBridge AI — Deterministic Skill-to-Course Recommendation Engine
 *
 * Independent of Gemini. Uses the Phase 6 SkillGapAnalysis competency results
 * (MISSING and PARTIAL competencies with their importanceWeight) and matches
 * them against CourseSkill records using Phase 6 skill normalization & synonyms.
 */

import { roundScore } from "../config/scoringConfig";
import {
  isProtectedDistinctPair,
  normalizeSkillName,
  resolveCanonicalSkill,
  splitCompositeSkill,
} from "./skillNormalizer";

export interface GapCompetencyInput {
  skillId: string;
  skillName: string;
  importanceWeight: number;
  mandatory: boolean;
  matchStatus: "MATCHED" | "PARTIAL" | "MISSING";
}

export interface CourseCandidateSkillInput {
  skillName: string;
  skillSynonyms?: string[];
  learningOutcome?: string;
  coverageLevel?: "introductory" | "intermediate" | "comprehensive";
}

export interface CourseCandidateInput {
  courseId: string;
  courseName: string;
  slug: string;
  sectorName: string;
  nsqfLevel?: number;
  duration?: number;
  durationUnit?: string;
  verificationStatus: string;
  pmkvyAssociated: boolean;
  skills: CourseCandidateSkillInput[];
  skillsCoveredFallback?: string[];
}

export interface RecommendedCourseOutput {
  courseId: string;
  courseName: string;
  slug: string;
  sectorName: string;
  nsqfLevel?: number;
  duration?: number;
  durationUnit?: string;
  verificationStatus: string;
  pmkvyAssociated: boolean;
  relevanceScore: number;
  coveredMissingSkills: string[];
  coveredPartialSkills: string[];
  explanation: string;
}

export const RECOMMENDATION_METHOD = "deterministic-skill-coverage-v1" as const;

const COVERAGE_MULTIPLIER: Record<string, number> = {
  comprehensive: 1.0,
  intermediate: 0.85,
  introductory: 0.65,
};

function courseCoversSkill(
  gapSkillName: string,
  courseSkill: CourseCandidateSkillInput
): boolean {
  if (isProtectedDistinctPair(gapSkillName, courseSkill.skillName)) {
    return false;
  }

  const gapNorm = normalizeSkillName(gapSkillName);
  const gapCanon = resolveCanonicalSkill(gapSkillName, courseSkill.skillSynonyms).canonical;
  const csNorm = normalizeSkillName(courseSkill.skillName);
  const csCanon = resolveCanonicalSkill(courseSkill.skillName, courseSkill.skillSynonyms).canonical;

  if (gapNorm === csNorm || gapCanon === csCanon) {
    return true;
  }

  // Composite skill check (e.g. gap "HTML5 & CSS3" vs course "HTML5" or vice versa)
  const gapParts = splitCompositeSkill(gapSkillName);
  if (
    gapParts.some(
      (p) =>
        !isProtectedDistinctPair(p, courseSkill.skillName) &&
        resolveCanonicalSkill(p).canonical === csCanon
    )
  ) {
    return true;
  }

  const csParts = splitCompositeSkill(courseSkill.skillName);
  if (
    csParts.some(
      (p) =>
        !isProtectedDistinctPair(gapSkillName, p) &&
        resolveCanonicalSkill(p).canonical === gapCanon
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Rank candidate courses deterministically based on how well they address
 * MISSING (weight factor 1.0) and PARTIAL (weight factor 0.5) competencies.
 * Never recommends a course solely because its title sounds similar.
 */
export function recommendCoursesForGaps(
  competencyResults: GapCompetencyInput[],
  candidateCourses: CourseCandidateInput[]
): RecommendedCourseOutput[] {
  const missingGaps = competencyResults.filter((c) => c.matchStatus === "MISSING");
  const partialGaps = competencyResults.filter((c) => c.matchStatus === "PARTIAL");

  if (missingGaps.length === 0 && partialGaps.length === 0) {
    return [];
  }

  // Total possible gap weight = sum(missing weights * 1.0) + sum(partial weights * 0.5)
  const totalGapNeed =
    missingGaps.reduce((sum, g) => sum + Math.max(0.1, g.importanceWeight || 1), 0) +
    partialGaps.reduce((sum, g) => sum + Math.max(0.1, g.importanceWeight || 1) * 0.5, 0);

  const ranked: RecommendedCourseOutput[] = [];

  for (const course of candidateCourses) {
    const courseSkills: CourseCandidateSkillInput[] =
      course.skills.length > 0
        ? course.skills
        : (course.skillsCoveredFallback ?? []).map((name) => ({
            skillName: name,
            coverageLevel: "intermediate",
          }));

    if (courseSkills.length === 0) continue;

    const coveredMissingSkills: string[] = [];
    const coveredPartialSkills: string[] = [];
    let coveredWeightSum = 0;

    for (const gap of missingGaps) {
      const matchedCs = courseSkills.find((cs) => courseCoversSkill(gap.skillName, cs));
      if (matchedCs) {
        coveredMissingSkills.push(gap.skillName);
        const w = Math.max(0.1, gap.importanceWeight || 1);
        const mult = COVERAGE_MULTIPLIER[matchedCs.coverageLevel ?? "intermediate"] ?? 0.85;
        coveredWeightSum += w * 1.0 * mult;
      }
    }

    for (const gap of partialGaps) {
      const matchedCs = courseSkills.find((cs) => courseCoversSkill(gap.skillName, cs));
      if (matchedCs) {
        coveredPartialSkills.push(gap.skillName);
        const w = Math.max(0.1, gap.importanceWeight || 1);
        const mult = COVERAGE_MULTIPLIER[matchedCs.coverageLevel ?? "intermediate"] ?? 0.85;
        coveredWeightSum += w * 0.5 * mult;
      }
    }

    if (coveredMissingSkills.length === 0 && coveredPartialSkills.length === 0) {
      continue;
    }

    const baseScore = totalGapNeed > 0 ? (coveredWeightSum / totalGapNeed) * 100 : 0;
    const verifiedBonus = course.verificationStatus === "verified" ? 2 : 0;
    const relevanceScore = roundScore(Math.min(100, baseScore + verifiedBonus));

    const parts: string[] = [];
    if (coveredMissingSkills.length > 0) {
      parts.push(
        `Covers ${coveredMissingSkills.length} missing skill(s): ${coveredMissingSkills.join(", ")}`
      );
    }
    if (coveredPartialSkills.length > 0) {
      parts.push(
        `Strengthens ${coveredPartialSkills.length} partial skill(s): ${coveredPartialSkills.join(", ")}`
      );
    }

    ranked.push({
      courseId: course.courseId,
      courseName: course.courseName,
      slug: course.slug,
      sectorName: course.sectorName,
      nsqfLevel: course.nsqfLevel,
      duration: course.duration,
      durationUnit: course.durationUnit,
      verificationStatus: course.verificationStatus,
      pmkvyAssociated: course.pmkvyAssociated,
      relevanceScore,
      coveredMissingSkills,
      coveredPartialSkills,
      explanation: `${parts.join(". ")}.`,
    });
  }

  return ranked.sort((a, b) => {
    if (b.relevanceScore !== a.relevanceScore) return b.relevanceScore - a.relevanceScore;
    if (b.coveredMissingSkills.length !== a.coveredMissingSkills.length) {
      return b.coveredMissingSkills.length - a.coveredMissingSkills.length;
    }
    return a.courseName.localeCompare(b.courseName);
  });
}
