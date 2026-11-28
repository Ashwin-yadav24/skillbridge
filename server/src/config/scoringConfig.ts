/**
 * SkillBridge AI — Scoring Configuration
 *
 * Project-defined deterministic scoring rules for Phase 6 Skill Gap Analysis.
 * Kept separate from matching business logic for transparency and auditability.
 */

export type MatchStatus = "MATCHED" | "PARTIAL" | "MISSING";

export const MATCH_VALUES: Record<MatchStatus, number> = {
  MATCHED: 1.0,
  PARTIAL: 0.5,
  MISSING: 0.0,
} as const;

export const SCORING_METHOD = "project-weighted-v1" as const;

/**
 * Fallback weight used only when an OccupationSkill record has no numeric
 * importanceWeight defined. Explicit 0 weights are preserved as 0.
 */
export const FALLBACK_COMPETENCY_WEIGHT = 1.0;

/**
 * Round a percentage score consistently to 1 decimal place.
 */
export function roundScore(rawPercentage: number): number {
  if (!Number.isFinite(rawPercentage) || rawPercentage <= 0) return 0;
  if (rawPercentage >= 100) return 100;
  return Math.round(rawPercentage * 10) / 10;
}
