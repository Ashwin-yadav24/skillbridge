/**
 * SkillBridge AI — AI Recommendation Service (Phase 8)
 *
 * Ranks courses deterministically via `recommendationScoringService`, then uses
 * Gemini to generate personalized explanations and learning guidance.
 *
 * SECURITY & RELIABILITY:
 * - Never sends PII (email, phone, raw resume text) to Gemini.
 * - Never trusts Gemini to invent courses, centres, or DB IDs.
 * - Validates Gemini output with Zod; falls back gracefully on 503/timeout/invalid JSON.
 */

/* eslint-disable @typescript-eslint/no-require-imports */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { GoogleGenAI } = require("@google/genai") as { GoogleGenAI: new (opts: { apiKey: string }) => any };

import { z } from "zod/v4";
import mongoose from "mongoose";
import { Course } from "../models/Course";
import { CourseSkill } from "../models/CourseSkill";
import { TrainingCentre } from "../models/TrainingCentre";
import {
  CAREER_SCORING_METHOD,
  scoreCoursesForCareer,
  type GapSkillItem,
  type ScoringCourseInput,
  type ScoredCourseResult,
} from "./recommendationScoringService";

const MODEL_CANDIDATES = [
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
];

const AiExplanationSchema = z.object({
  summary: z.string().trim().min(5).max(1000),
  courseReasons: z
    .array(
      z.object({
        courseIndex: z.number().int().min(0),
        explanation: z.string().trim().min(5).max(500),
      })
    )
    .default([]),
  learningSequenceTips: z.array(z.string().trim().min(3).max(300)).default([]),
});

export interface GeneratedCareerRecommendationPayload {
  recommendedCourses: ScoredCourseResult[];
  recommendedSkills: string[];
  recommendationReasons: string[];
  aiGuidanceSummary: string;
  aiExplanationStatus: "generated" | "fallback";
  recommendationScore: number;
  scoringMethod: string;
}

export type GeminiJsonCaller = (prompt: string) => Promise<unknown>;

async function defaultGeminiJsonCall(prompt: string): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured.");
  const client = new GoogleGenAI({ apiKey });

  let lastErr: Error | null = null;
  for (let i = 0; i < MODEL_CANDIDATES.length; i++) {
    const model = MODEL_CANDIDATES[i];
    try {
      const response = await Promise.race([
        client.models.generateContent({
          model,
          contents: prompt,
          config: {
            temperature: 0.2,
            maxOutputTokens: 2048,
            responseMimeType: "application/json",
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Gemini timed out")), 25_000)
        ),
      ]);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = response as any;
      const text: string =
        (typeof raw.text === "string" && raw.text.length > 0 ? raw.text : null) ??
        raw.candidates?.[0]?.content?.parts?.[0]?.text ??
        "";

      const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      return JSON.parse(cleaned);
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
      if (i < MODEL_CANDIDATES.length - 1) {
        await new Promise((r) => setTimeout(r, 800));
      }
    }
  }
  throw lastErr ?? new Error("Gemini call failed.");
}

export async function generateCareerRecommendationsForAnalysis(
  params: {
    occupationTitle: string;
    sectorName: string;
    currentMatchScore: number;
    competencyResults: GapSkillItem[];
    educationSummary?: string;
    limit?: number;
  },
  geminiCaller: GeminiJsonCaller = defaultGeminiJsonCall
): Promise<GeneratedCareerRecommendationPayload> {
  const {
    occupationTitle,
    sectorName,
    currentMatchScore,
    competencyResults,
    educationSummary = "",
    limit = 6,
  } = params;

  const activeCourses = await Course.find({ isActive: true })
    .populate("sector", "name")
    .limit(200)
    .lean();

  const courseIds = activeCourses.map((c) => c._id);

  const [courseSkills, centres] = await Promise.all([
    CourseSkill.find({ courseId: { $in: courseIds } })
      .populate("skillId", "name synonyms")
      .lean(),
    TrainingCentre.find({ availableCourses: { $in: courseIds }, isActive: true })
      .select("centreName city state availableCourses")
      .limit(200)
      .lean(),
  ]);

  const skillsMap = new Map<
    string,
    Array<{ skillName: string; skillSynonyms?: string[] }>
  >();
  for (const link of courseSkills) {
    const sk = link.skillId as unknown as { name?: string; synonyms?: string[] } | null;
    if (!sk?.name) continue;
    const cid = link.courseId.toString();
    const list = skillsMap.get(cid) ?? [];
    list.push({ skillName: sk.name, skillSynonyms: sk.synonyms ?? [] });
    skillsMap.set(cid, list);
  }

  const centresMap = new Map<
    string,
    Array<{ centreId: string; centreName: string; city: string; state: string }>
  >();
  for (const ctr of centres) {
    for (const cidObj of ctr.availableCourses as mongoose.Types.ObjectId[]) {
      const cid = cidObj.toString();
      const arr = centresMap.get(cid) ?? [];
      if (arr.length < 3) {
        arr.push({
          centreId: ctr._id.toString(),
          centreName: ctr.centreName,
          city: ctr.city,
          state: ctr.state,
        });
      }
      centresMap.set(cid, arr);
    }
  }

  const candidates: ScoringCourseInput[] = activeCourses.map((c) => {
    const sec = c.sector as unknown as { name?: string } | null;
    const pmkvyAssociated = (c.schemeAssociations ?? []).some(
      (s: { schemeName: string; verified?: boolean }) =>
        s.schemeName.toLowerCase().includes("pmkvy") && Boolean(s.verified)
    );
    return {
      courseId: c._id.toString(),
      courseName: c.courseName,
      slug: c.slug,
      sectorName: sec?.name ?? "Unknown",
      verificationStatus: c.verificationStatus,
      sourceName: c.sourceInformation?.name ?? "Not specified",
      pmkvyAssociated,
      eligibility: c.eligibility,
      learningOutcomes: c.learningOutcomes ?? [],
      skills: skillsMap.get(c._id.toString()) ?? [],
      skillsCoveredFallback: c.skillsCovered ?? [],
      centreReferences: centresMap.get(c._id.toString()) ?? [],
    };
  });

  const scored = scoreCoursesForCareer(competencyResults, sectorName, candidates).slice(
    0,
    limit
  );

  const missingOrPartialSkills = competencyResults
    .filter((c) => c.matchStatus === "MISSING" || c.matchStatus === "PARTIAL")
    .map((c) => c.skillName);

  if (scored.length === 0) {
    return {
      recommendedCourses: [],
      recommendedSkills: missingOrPartialSkills,
      recommendationReasons: [
        activeCourses.length === 0
          ? "No active courses are currently available in the catalogue."
          : "No active courses in the catalogue currently match your missing or partial competencies.",
      ],
      aiGuidanceSummary:
        activeCourses.length === 0
          ? "The course catalogue is currently empty. Ask an administrator to import courses or check back later."
          : "No matching courses were found for your remaining skill gaps. Focus on self-directed practice for your missing competencies.",
      aiExplanationStatus: "fallback",
      recommendationScore: 0,
      scoringMethod: CAREER_SCORING_METHOD,
    };
  }

  const topScore = scored[0].recommendationScore;

  // Ask Gemini ONLY for natural-language explanations referencing indexed courses — no ID invention
  const prompt = `You are a career guidance assistant for SkillBridge AI.
Target occupation: ${occupationTitle} (${sectorName})
Current deterministic skill match score: ${currentMatchScore}%
Education context: ${educationSummary || "Not specified"}
Missing/partial skills to develop: ${missingOrPartialSkills.join(", ")}

Ranked courses from database (reference ONLY by courseIndex):
${scored
  .map(
    (c, idx) =>
      `[${idx}] "${c.courseName}" (${c.verificationStatus}, score ${c.recommendationScore}%, covers: ${c.skillsCovered.join(", ")})`
  )
  .join("\n")}

Return ONLY valid JSON matching:
{
  "summary": "2-3 sentence guidance explaining how these courses close the student's skill gaps without claiming official certification unless verified",
  "courseReasons": [{ "courseIndex": 0, "explanation": "1-2 sentence explanation of why this course helps" }],
  "learningSequenceTips": ["tip 1", "tip 2"]
}`;

  try {
    const rawAi = await geminiCaller(prompt);
    const parsed = AiExplanationSchema.safeParse(rawAi);
    if (!parsed.success) {
      throw new Error("Invalid AI explanation schema");
    }

    const reasonByIdx = new Map(
      parsed.data.courseReasons.map((r) => [r.courseIndex, r.explanation])
    );

    const enrichedCourses = scored.map((c, idx) => ({
      ...c,
      reason: reasonByIdx.get(idx) ?? c.reason,
    }));

    return {
      recommendedCourses: enrichedCourses,
      recommendedSkills: missingOrPartialSkills,
      recommendationReasons:
        parsed.data.learningSequenceTips.length > 0
          ? parsed.data.learningSequenceTips
          : enrichedCourses.map((c) => c.reason),
      aiGuidanceSummary: parsed.data.summary,
      aiExplanationStatus: "generated",
      recommendationScore: topScore,
      scoringMethod: CAREER_SCORING_METHOD,
    };
  } catch {
    // Graceful fallback — deterministic explanations remain intact
    return {
      recommendedCourses: scored,
      recommendedSkills: missingOrPartialSkills,
      recommendationReasons: scored.map((c) => `${c.courseName}: ${c.reason}`),
      aiGuidanceSummary: `Based on your ${currentMatchScore}% match for ${occupationTitle}, prioritizing ${scored[0].courseName} addresses your highest-impact missing competencies.`,
      aiExplanationStatus: "fallback",
      recommendationScore: topScore,
      scoringMethod: CAREER_SCORING_METHOD,
    };
  }
}

