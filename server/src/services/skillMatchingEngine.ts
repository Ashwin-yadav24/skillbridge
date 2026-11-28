/**
 * SkillBridge AI — Deterministic Skill Matching Engine
 *
 * Independent of Gemini. Compares confirmed resume-identified skills against
 * an occupation's required competencies and computes a weighted match score.
 */

import {
  FALLBACK_COMPETENCY_WEIGHT,
  MATCH_VALUES,
  SCORING_METHOD,
  roundScore,
  type MatchStatus,
} from "../config/scoringConfig";
import type { MatchingMethod } from "../models/SkillGapAnalysis";
import {
  isProtectedDistinctPair,
  normalizeSkillName,
  resolveCanonicalSkill,
  splitCompositeSkill,
} from "./skillNormalizer";

export interface ResumeSkillInput {
  name: string;
  category?: string;
  evidence?: string;
}

export interface OccupationCompetencyInput {
  skillId: string;
  skillName: string;
  skillCategory?: string;
  skillSynonyms?: string[];
  relatedSkillNames?: string[];
  competencyDescription?: string;
  importanceWeight?: number | null;
  mandatory?: boolean;
  proficiencyExpectation?: string;
}

export interface EvaluatedCompetencyResult {
  skillId: string;
  skillName: string;
  skillCategory: string;
  requiredCompetency: string;
  importanceWeight: number;
  mandatory: boolean;
  proficiencyExpectation: string;
  matchStatus: MatchStatus;
  matchValue: number;
  matchedResumeSkill: string | null;
  resumeEvidence: string | null;
  matchingMethod: MatchingMethod;
  explanation: string;
}

export interface SkillGapEvaluationOutput {
  overallMatchScore: number;
  totalCompetencies: number;
  matchedCount: number;
  partialCount: number;
  missingCount: number;
  totalWeight: number;
  weightedScoreSum: number;
  competencyResults: EvaluatedCompetencyResult[];
  scoringMethod: string;
  scoringExplanation: string;
}

const STOP_WORDS = new Set([
  "and",
  "or",
  "of",
  "the",
  "in",
  "for",
  "to",
  "with",
  "a",
  "an",
  "basics",
  "basic",
  "fundamentals",
  "management",
  "operations",
  "skills",
  "skill",
  "data",
  "system",
  "systems",
]);

function extractSignificantTokens(text: string): string[] {
  return normalizeSkillName(text)
    .split(/[\s/,-]+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

/**
 * Validate and sanitize a competency weight.
 * - Undefined/null falls back to FALLBACK_COMPETENCY_WEIGHT.
 * - Negative or non-finite values are clamped to 0.
 */
export function sanitizeWeight(weight: number | null | undefined): number {
  if (weight === undefined || weight === null) {
    return FALLBACK_COMPETENCY_WEIGHT;
  }
  if (typeof weight !== "number" || !Number.isFinite(weight) || weight < 0) {
    return 0;
  }
  return weight;
}

/**
 * Evaluate a single required competency against the student's confirmed resume skills.
 */
function matchCompetency(
  comp: OccupationCompetencyInput,
  resumeSkills: ResumeSkillInput[]
): Omit<
  EvaluatedCompetencyResult,
  | "skillId"
  | "skillName"
  | "skillCategory"
  | "requiredCompetency"
  | "importanceWeight"
  | "mandatory"
  | "proficiencyExpectation"
> {
  const reqNorm = normalizeSkillName(comp.skillName);
  const reqResolved = resolveCanonicalSkill(comp.skillName, comp.skillSynonyms);
  const reqSynonymsNorm = (comp.skillSynonyms ?? []).map((s) =>
    normalizeSkillName(s)
  );
  const reqCompositeParts = splitCompositeSkill(comp.skillName);

  // 1. Exact normalized match
  for (const rs of resumeSkills) {
    const rsNorm = normalizeSkillName(rs.name);
    if (!rsNorm) continue;

    if (rsNorm === reqNorm) {
      const evidence = rs.evidence?.trim() ?? "";
      if (evidence.length > 0) {
        return {
          matchStatus: "MATCHED",
          matchValue: MATCH_VALUES.MATCHED,
          matchedResumeSkill: rs.name,
          resumeEvidence: evidence,
          matchingMethod: "exact",
          explanation: `Exact skill match for "${comp.skillName}" supported by resume evidence ("${evidence}"). Note: resume evidence is not independently assessed proficiency.`,
        };
      }
      return {
        matchStatus: "PARTIAL",
        matchValue: MATCH_VALUES.PARTIAL,
        matchedResumeSkill: rs.name,
        resumeEvidence: null,
        matchingMethod: "exact",
        explanation: `"${rs.name}" matches "${comp.skillName}" by name, but no supporting resume evidence was provided; classified as PARTIAL rather than mastered.`,
      };
    }
  }

  // 2. Synonym / canonical match
  for (const rs of resumeSkills) {
    if (isProtectedDistinctPair(rs.name, comp.skillName)) continue;

    const rsResolved = resolveCanonicalSkill(rs.name, comp.skillSynonyms);
    const matchesCanonical = rsResolved.canonical === reqResolved.canonical;
    const matchesDbSynonym =
      reqSynonymsNorm.includes(rsResolved.normalized) ||
      reqSynonymsNorm.includes(rsResolved.canonical);

    if (matchesCanonical || matchesDbSynonym) {
      const evidence = rs.evidence?.trim() ?? "";
      if (evidence.length > 0) {
        return {
          matchStatus: "MATCHED",
          matchValue: MATCH_VALUES.MATCHED,
          matchedResumeSkill: rs.name,
          resumeEvidence: evidence,
          matchingMethod: "synonym",
          explanation: `Synonym match: resume skill "${rs.name}" maps to required skill "${comp.skillName}" with supporting evidence ("${evidence}").`,
        };
      }
      return {
        matchStatus: "PARTIAL",
        matchValue: MATCH_VALUES.PARTIAL,
        matchedResumeSkill: rs.name,
        resumeEvidence: null,
        matchingMethod: "synonym",
        explanation: `Synonym match: "${rs.name}" maps to "${comp.skillName}", but lacks supporting resume evidence; classified as PARTIAL.`,
      };
    }
  }

  // 3. Partial match: composite skill coverage, relatedSkills, or token overlap
  for (const rs of resumeSkills) {
    if (isProtectedDistinctPair(rs.name, comp.skillName)) continue;

    const rsResolved = resolveCanonicalSkill(rs.name);
    const rsParts = splitCompositeSkill(rs.name);

    // 3a. Composite skill (e.g. "HTML5 & CSS3" vs "HTML5", or "JavaScript / TypeScript" vs "TypeScript")
    if (reqCompositeParts.length > 0) {
      const partMatched = reqCompositeParts.some((part) => {
        const partCanonical = resolveCanonicalSkill(part).canonical;
        return (
          !isProtectedDistinctPair(rs.name, part) &&
          (part === rsResolved.normalized || partCanonical === rsResolved.canonical)
        );
      });
      if (partMatched) {
        return {
          matchStatus: "PARTIAL",
          matchValue: MATCH_VALUES.PARTIAL,
          matchedResumeSkill: rs.name,
          resumeEvidence: rs.evidence?.trim() || null,
          matchingMethod: "partial_token",
          explanation: `Partial coverage: "${rs.name}" covers part of the composite requirement "${comp.skillName}", but full competency across all parts is not confirmed.`,
        };
      }
    }

    if (rsParts.length > 0) {
      const partMatched = rsParts.some((part) => {
        const partCanonical = resolveCanonicalSkill(part).canonical;
        return (
          !isProtectedDistinctPair(part, comp.skillName) &&
          (part === reqNorm || partCanonical === reqResolved.canonical)
        );
      });
      if (partMatched) {
        return {
          matchStatus: "PARTIAL",
          matchValue: MATCH_VALUES.PARTIAL,
          matchedResumeSkill: rs.name,
          resumeEvidence: rs.evidence?.trim() || null,
          matchingMethod: "partial_token",
          explanation: `Partial coverage: "${rs.name}" mentions "${comp.skillName}" within a broader skill entry.`,
        };
      }
    }

    // 3b. Database-configured relatedSkills
    const relatedNorms = (comp.relatedSkillNames ?? []).map((r) =>
      resolveCanonicalSkill(r).canonical
    );
    if (relatedNorms.includes(rsResolved.canonical)) {
      return {
        matchStatus: "PARTIAL",
        matchValue: MATCH_VALUES.PARTIAL,
        matchedResumeSkill: rs.name,
        resumeEvidence: rs.evidence?.trim() || null,
        matchingMethod: "partial_token",
        explanation: `Related skill match: "${rs.name}" is related to "${comp.skillName}", providing partial support.`,
      };
    }

    // 3c. Significant token overlap (require >= 2 shared tokens, or 1 shared token
    // when the resume skill itself is a single-token concept like "Document" vs "Document management")
    const reqTokens = extractSignificantTokens(comp.skillName);
    const rsTokens = extractSignificantTokens(rs.name);
    const shared = reqTokens.filter(
      (t) => t.length >= 3 && rsTokens.includes(t)
    );
    if (
      shared.length >= 2 ||
      (shared.length === 1 &&
        rsTokens.length === 1 &&
        normalizeSkillName(comp.skillName) !== normalizeSkillName(rs.name))
    ) {
      return {
        matchStatus: "PARTIAL",
        matchValue: MATCH_VALUES.PARTIAL,
        matchedResumeSkill: rs.name,
        resumeEvidence: rs.evidence?.trim() || null,
        matchingMethod: "partial_token",
        explanation: `Partial token overlap (${shared.join(", ")}) between resume skill "${rs.name}" and required "${comp.skillName}"; evidence is incomplete.`,
      };
    }
  }

  // 4. Missing
  return {
    matchStatus: "MISSING",
    matchValue: MATCH_VALUES.MISSING,
    matchedResumeSkill: null,
    resumeEvidence: null,
    matchingMethod: "none",
    explanation: `No supporting evidence found in confirmed resume skills for "${comp.skillName}".`,
  };
}

/**
 * Run deterministic skill-gap evaluation and weighted score calculation.
 */
export function evaluateSkillGap(
  confirmedResumeSkills: ResumeSkillInput[],
  occupationCompetencies: OccupationCompetencyInput[]
): SkillGapEvaluationOutput {
  const safeResumeSkills = Array.isArray(confirmedResumeSkills)
    ? confirmedResumeSkills.filter((s) => typeof s?.name === "string" && s.name.trim().length > 0)
    : [];

  const safeCompetencies = Array.isArray(occupationCompetencies)
    ? occupationCompetencies
    : [];

  let matchedCount = 0;
  let partialCount = 0;
  let missingCount = 0;
  let totalWeight = 0;
  let weightedScoreSum = 0;

  const competencyResults: EvaluatedCompetencyResult[] = safeCompetencies.map(
    (comp) => {
      const weight = sanitizeWeight(comp.importanceWeight);
      const match = matchCompetency(comp, safeResumeSkills);

      if (match.matchStatus === "MATCHED") matchedCount++;
      else if (match.matchStatus === "PARTIAL") partialCount++;
      else missingCount++;

      totalWeight += weight;
      weightedScoreSum += weight * match.matchValue;

      return {
        skillId: comp.skillId,
        skillName: comp.skillName,
        skillCategory: comp.skillCategory ?? "General",
        requiredCompetency: comp.competencyDescription ?? "",
        importanceWeight: weight,
        mandatory: Boolean(comp.mandatory),
        proficiencyExpectation: comp.proficiencyExpectation ?? "intermediate",
        ...match,
      };
    }
  );

  const overallMatchScore =
    totalWeight > 0 ? roundScore((weightedScoreSum / totalWeight) * 100) : 0;

  const scoringExplanation =
    totalWeight > 0
      ? `Weighted score = (${Math.round(weightedScoreSum * 100) / 100} / ${Math.round(totalWeight * 100) / 100}) × 100 = ${overallMatchScore}%, using project scoring rules (Matched = 1.0, Partial = 0.5, Missing = 0.0).`
      : safeCompetencies.length === 0
      ? "No required competencies were found for this occupation; match score is 0%."
      : "Total competency weight is 0; match score defaults to 0% to prevent division by zero.";

  return {
    overallMatchScore,
    totalCompetencies: competencyResults.length,
    matchedCount,
    partialCount,
    missingCount,
    totalWeight: Math.round(totalWeight * 1000) / 1000,
    weightedScoreSum: Math.round(weightedScoreSum * 1000) / 1000,
    competencyResults,
    scoringMethod: SCORING_METHOD,
    scoringExplanation,
  };
}
