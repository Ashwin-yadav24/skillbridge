/**
 * SkillBridge AI — Personalized Career Roadmap Service (Phase 8)
 *
 * Generates a 5-stage personalized roadmap from the student's actual
 * SkillGapAnalysis and verified/demo DB courses.
 *
 * RELIABILITY:
 * - Never trusts AI-generated course IDs (only attaches verified DB Course refs).
 * - Validates Gemini JSON with Zod.
 * - Falls back to deterministic 5-stage roadmap generation if Gemini is unavailable.
 */

/* eslint-disable @typescript-eslint/no-require-imports */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { GoogleGenAI } = require("@google/genai") as { GoogleGenAI: new (opts: { apiKey: string }) => any };

import { z } from "zod/v4";
import mongoose from "mongoose";
import type { ScoredCourseResult } from "./recommendationScoringService";
import type { GeminiJsonCaller } from "./aiRecommendationService";

const MODEL_CANDIDATES = [
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
];

const AiRoadmapSchema = z.object({
  estimatedDuration: z.string().trim().min(2).max(120),
  completionCriteria: z.string().trim().min(5).max(500),
  stages: z
    .array(
      z.object({
        stageNumber: z.number().int().min(1).max(10),
        title: z.string().trim().min(3).max(200),
        description: z.string().trim().min(5).max(800),
        skills: z.array(z.string().trim()).default([]),
        courseIndexes: z.array(z.number().int().min(0)).default([]),
        practicalTasks: z.array(z.string().trim().min(2)).min(1),
        milestones: z.array(z.string().trim().min(2)).min(1),
        estimatedDuration: z.string().trim().min(2).max(80),
      })
    )
    .min(3)
    .max(7),
});

export interface RoadmapGenerationResult {
  careerGoal: string;
  stages: Array<{
    stageNumber: number;
    title: string;
    description: string;
    skills: string[];
    recommendedCourses: Array<{
      courseId: mongoose.Types.ObjectId;
      courseName: string;
      verificationStatus: string;
    }>;
    practicalTasks: Array<{ title: string; completed: boolean }>;
    milestones: string[];
    estimatedDuration: string;
    completionStatus: "pending" | "in_progress" | "completed";
  }>;
  estimatedDuration: string;
  completionCriteria: string;
  generatedBy: "gemini+deterministic" | "deterministic-fallback";
}

async function defaultRoadmapGeminiCall(prompt: string): Promise<unknown> {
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
            maxOutputTokens: 3072,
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

function buildDeterministicRoadmap(params: {
  occupationTitle: string;
  careerGoal: string;
  matchedSkills: string[];
  partialSkills: string[];
  missingSkills: string[];
  recommendedCourses: ScoredCourseResult[];
}): RoadmapGenerationResult {
  const {
    occupationTitle,
    careerGoal,
    matchedSkills,
    partialSkills,
    missingSkills,
    recommendedCourses,
  } = params;

  const courseRefs = recommendedCourses.slice(0, 3).map((c) => ({
    courseId: new mongoose.Types.ObjectId(c.courseId),
    courseName: c.courseName,
    verificationStatus: c.verificationStatus,
  }));

  const stages = [
    {
      stageNumber: 1,
      title: "Strengthen Existing & Partial Fundamentals",
      description: `Consolidate your current strengths (${matchedSkills.slice(0, 4).join(", ") || "core foundations"}) and close partial gaps (${partialSkills.slice(0, 4).join(", ") || "review basics"}) for ${occupationTitle}.`,
      skills: partialSkills.length > 0 ? partialSkills : matchedSkills.slice(0, 4),
      recommendedCourses: [],
      practicalTasks: [
        {
          title: `Document concrete project evidence for ${partialSkills[0] ?? matchedSkills[0] ?? "your core skills"}`,
          completed: false,
        },
        { title: "Complete a self-assessment checklist against occupation requirements", completed: false },
      ],
      milestones: ["Core and partial competencies verified with practical examples"],
      estimatedDuration: "1–2 weeks (estimate)",
      completionStatus: "in_progress" as const,
    },
    {
      stageNumber: 2,
      title: `Learn Missing ${occupationTitle} Competencies`,
      description: `Focus on high-priority missing skills: ${missingSkills.slice(0, 5).join(", ") || "role-specific skills"}.`,
      skills: missingSkills,
      recommendedCourses: [],
      practicalTasks: missingSkills.slice(0, 3).map((sk) => ({
        title: `Study core concepts and complete guided exercises in ${sk}`,
        completed: false,
      })),
      milestones: [`Foundational proficiency exercises completed for ${missingSkills.length || 1} skill(s)`],
      estimatedDuration: "3–5 weeks (estimate)",
      completionStatus: "pending" as const,
    },
    {
      stageNumber: 3,
      title: "Complete Relevant Training Courses",
      description:
        courseRefs.length > 0
          ? `Enroll in and complete matched training programmes: ${courseRefs.map((c) => c.courseName).join(", ")}.`
          : "Complete structured training modules aligned to your missing competencies.",
      skills: missingSkills.slice(0, 4),
      recommendedCourses: courseRefs,
      practicalTasks:
        courseRefs.length > 0
          ? courseRefs.map((c) => ({ title: `Complete modules & assessments for ${c.courseName}`, completed: false }))
          : [{ title: "Complete a structured online or centre-based course", completed: false }],
      milestones: ["Course assessments and practice labs completed"],
      estimatedDuration: "4–8 weeks (estimate)",
      completionStatus: "pending" as const,
    },
    {
      stageNumber: 4,
      title: "Build Practical Portfolio Projects",
      description: `Apply ${[...missingSkills, ...partialSkills].slice(0, 4).join(", ") || occupationTitle} skills in realistic applied tasks.`,
      skills: [...missingSkills, ...partialSkills].slice(0, 5),
      recommendedCourses: [],
      practicalTasks: [
        { title: `Build a capstone mini-project demonstrating ${occupationTitle} workflows`, completed: false },
        { title: "Update your resume with measurable outcomes and re-run Skill Gap Analysis", completed: false },
      ],
      milestones: ["Portfolio project documented and resume updated"],
      estimatedDuration: "2–3 weeks (estimate)",
      completionStatus: "pending" as const,
    },
    {
      stageNumber: 5,
      title: `Prepare for ${occupationTitle} Assessments & Interviews`,
      description: "Review occupation-specific competency standards, mock interviews, and practical evaluations.",
      skills: [...matchedSkills, ...missingSkills].slice(0, 5),
      recommendedCourses: [],
      practicalTasks: [
        { title: `Practice ${occupationTitle} technical & scenario-based interview questions`, completed: false },
        { title: "Verify updated Skill Match Score reaches 80%+ on SkillBridge", completed: false },
      ],
      milestones: [`Assessment-ready for ${careerGoal}`],
      estimatedDuration: "1–2 weeks (estimate)",
      completionStatus: "pending" as const,
    },
  ];

  return {
    careerGoal,
    stages,
    estimatedDuration: "11–20 weeks (project estimate, not an official PMKVY timeline)",
    completionCriteria: `Complete all 5 stages, finish recommended coursework, and re-run Skill Gap Analysis for ${occupationTitle}.`,
    generatedBy: "deterministic-fallback",
  };
}

export async function generatePersonalizedRoadmap(
  params: {
    occupationTitle: string;
    careerGoal: string;
    currentMatchScore: number;
    matchedSkills: string[];
    partialSkills: string[];
    missingSkills: string[];
    recommendedCourses: ScoredCourseResult[];
  },
  geminiCaller: GeminiJsonCaller = defaultRoadmapGeminiCall
): Promise<RoadmapGenerationResult> {
  const {
    occupationTitle,
    careerGoal,
    currentMatchScore,
    matchedSkills,
    partialSkills,
    missingSkills,
    recommendedCourses,
  } = params;

  const prompt = `You are a career architect for SkillBridge AI.
Create a personalized 5-stage learning roadmap for a student targeting:
- Occupation: ${occupationTitle}
- Career Goal: ${careerGoal}
- Current Skill Match Score: ${currentMatchScore}%
- Matched Skills: ${matchedSkills.join(", ") || "None"}
- Partial Skills: ${partialSkills.join(", ") || "None"}
- Missing Skills: ${missingSkills.join(", ") || "None"}

Available database courses (reference ONLY by courseIndex, never invent courses):
${recommendedCourses.map((c, i) => `[${i}] ${c.courseName} (covers: ${c.skillsCovered.join(", ")})`).join("\n") || "None available"}

Return ONLY valid JSON:
{
  "estimatedDuration": "e.g. 10-16 weeks (project estimate)",
  "completionCriteria": "Clear criteria to be ready for ${occupationTitle}",
  "stages": [
    {
      "stageNumber": 1,
      "title": "Stage title tailored to ${occupationTitle}",
      "description": "Actionable description",
      "skills": ["skill1"],
      "courseIndexes": [0],
      "practicalTasks": ["task 1", "task 2"],
      "milestones": ["milestone 1"],
      "estimatedDuration": "2 weeks (estimate)"
    }
  ]
}`;

  try {
    const rawAi = await geminiCaller(prompt);
    const parsed = AiRoadmapSchema.safeParse(rawAi);
    if (!parsed.success) {
      throw new Error("Invalid AI roadmap schema");
    }

    const stages = parsed.data.stages.map((st, idx) => {
      // Map ONLY valid courseIndexes to verified MongoDB Course records
      const linkedCourses = st.courseIndexes
        .filter((ci) => ci >= 0 && ci < recommendedCourses.length)
        .map((ci) => {
          const c = recommendedCourses[ci];
          return {
            courseId: new mongoose.Types.ObjectId(c.courseId),
            courseName: c.courseName,
            verificationStatus: c.verificationStatus,
          };
        });

      return {
        stageNumber: st.stageNumber ?? idx + 1,
        title: st.title,
        description: st.description,
        skills: st.skills,
        recommendedCourses: linkedCourses,
        practicalTasks: st.practicalTasks.map((t) => ({ title: t, completed: false })),
        milestones: st.milestones,
        estimatedDuration: st.estimatedDuration,
        completionStatus: (idx === 0 ? "in_progress" : "pending") as
          | "pending"
          | "in_progress"
          | "completed",
      };
    });

    return {
      careerGoal,
      stages,
      estimatedDuration: parsed.data.estimatedDuration,
      completionCriteria: parsed.data.completionCriteria,
      generatedBy: "gemini+deterministic",
    };
  } catch {
    return buildDeterministicRoadmap({
      occupationTitle,
      careerGoal,
      matchedSkills,
      partialSkills,
      missingSkills,
      recommendedCourses,
    });
  }
}

