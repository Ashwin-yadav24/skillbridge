/**
 * SkillBridge AI — Progress Tracking & Skill-Gap Comparison Service (Phase 10)
 */

import mongoose from "mongoose";
import { Resume } from "../models/Resume";
import { Occupation } from "../models/Occupation";
import { OccupationSkill } from "../models/OccupationSkill";
import { SkillGapAnalysis } from "../models/SkillGapAnalysis";
import { CareerRoadmap } from "../models/CareerRoadmap";
import { StudentSkillProgress } from "../models/StudentSkillProgress";
import { CourseProgress } from "../models/CourseProgress";
import { StudentProject } from "../models/StudentProject";
import { ProgressActivity } from "../models/ProgressActivity";
import {
  evaluateSkillGap,
  type OccupationCompetencyInput,
  type ResumeSkillInput,
} from "./skillMatchingEngine";
import { createNotificationIfNew } from "./notificationService";

export interface AnalysisComparisonResult {
  occupationId: string;
  occupationTitle: string;
  previousAnalysisId: string | null;
  currentAnalysisId: string;
  previousScore: number | null;
  currentScore: number;
  scoreDifference: number | null;
  newlyMatchedSkills: string[];
  improvedSkills: string[];
  unchangedSkills: string[];
  stillMissingSkills: string[];
  scoringMethodChanged: boolean;
  catalogueCompetenciesChanged: boolean;
  history: Array<{
    analysisId: string;
    score: number;
    matchedCount: number;
    partialCount: number;
    missingCount: number;
    analyzedAt: Date;
  }>;
}

interface ComparableAnalysis {
  _id: mongoose.Types.ObjectId | string;
  occupationId: mongoose.Types.ObjectId | string;
  overallMatchScore: number;
  totalCompetencies: number;
  matchedCount: number;
  partialCount: number;
  missingCount: number;
  scoringMethod: string;
  analyzedAt: Date;
  occupationSnapshot?: { title?: string };
  competencyResults?: Array<{
    skillName: string;
    matchStatus: "MATCHED" | "PARTIAL" | "MISSING";
  }>;
}

/**
 * Pure deterministic comparison between the latest two analyses for an occupation.
 */
export function compareAnalyses(
  analysesNewestFirst: ComparableAnalysis[]
): AnalysisComparisonResult | null {
  if (!analysesNewestFirst || analysesNewestFirst.length === 0) return null;

  const current = analysesNewestFirst[0];
  const previous = analysesNewestFirst.length > 1 ? analysesNewestFirst[1] : null;

  const prevStatusMap = new Map<string, "MATCHED" | "PARTIAL" | "MISSING">();
  for (const c of previous?.competencyResults ?? []) {
    prevStatusMap.set(c.skillName.toLowerCase(), c.matchStatus);
  }

  const newlyMatchedSkills: string[] = [];
  const improvedSkills: string[] = [];
  const unchangedSkills: string[] = [];
  const stillMissingSkills: string[] = [];

  for (const c of current.competencyResults ?? []) {
    const prevStatus = prevStatusMap.get(c.skillName.toLowerCase());

    if (!previous || !prevStatus) {
      if (c.matchStatus === "MISSING") stillMissingSkills.push(c.skillName);
      else unchangedSkills.push(c.skillName);
      continue;
    }

    if (prevStatus !== "MATCHED" && c.matchStatus === "MATCHED") {
      newlyMatchedSkills.push(c.skillName);
    } else if (prevStatus === "MISSING" && c.matchStatus === "PARTIAL") {
      improvedSkills.push(c.skillName);
    } else if (c.matchStatus === "MISSING") {
      stillMissingSkills.push(c.skillName);
    } else {
      unchangedSkills.push(c.skillName);
    }
  }

  const scoreDifference = previous
    ? Math.round((current.overallMatchScore - previous.overallMatchScore) * 10) / 10
    : null;

  return {
    occupationId: current.occupationId.toString(),
    occupationTitle: current.occupationSnapshot?.title ?? "Unknown",
    previousAnalysisId: previous ? previous._id.toString() : null,
    currentAnalysisId: current._id.toString(),
    previousScore: previous ? previous.overallMatchScore : null,
    currentScore: current.overallMatchScore,
    scoreDifference,
    newlyMatchedSkills,
    improvedSkills,
    unchangedSkills,
    stillMissingSkills,
    scoringMethodChanged: previous
      ? previous.scoringMethod !== current.scoringMethod
      : false,
    catalogueCompetenciesChanged: previous
      ? previous.totalCompetencies !== current.totalCompetencies
      : false,
    history: [...analysesNewestFirst]
      .reverse()
      .map((a) => ({
        analysisId: a._id.toString(),
        score: a.overallMatchScore,
        matchedCount: a.matchedCount,
        partialCount: a.partialCount,
        missingCount: a.missingCount,
        analyzedAt: a.analyzedAt,
      })),
  };
}

/**
 * Re-run deterministic skill-gap analysis using confirmed resume skills plus
 * student-updated skills that have supporting evidence. Never overwrites
 * previous analysis records.
 */
export async function reassessOccupationSkillGap(params: {
  userId: string;
  occupationId: string;
  resumeId?: string;
}) {
  const { userId, occupationId, resumeId } = params;

  const occupation = await Occupation.findOne({ _id: occupationId, isActive: true })
    .populate("sector", "name")
    .lean();
  if (!occupation) {
    throw new Error("OCCUPATION_NOT_FOUND");
  }

  const resume = resumeId
    ? await Resume.findOne({ _id: resumeId, userId, status: "completed" }).lean()
    : await Resume.findOne({ userId, status: "completed" })
        .sort({ createdAt: -1 })
        .lean();

  if (!resume || !resume.extractedData) {
    throw new Error("COMPLETED_RESUME_REQUIRED");
  }

  const [occSkills, skillProgressDocs] = await Promise.all([
    OccupationSkill.find({ occupationId: occupation._id })
      .populate({
        path: "skillId",
        select: "name category synonyms relatedSkills",
        populate: { path: "relatedSkills", select: "name" },
      })
      .lean(),
    StudentSkillProgress.find({
      userId,
      learningStatus: { $in: ["Practiced", "Completed"] },
    }).lean(),
  ]);

  const competencies: OccupationCompetencyInput[] = [];
  for (const os of occSkills) {
    const sk = os.skillId as unknown as {
      _id?: mongoose.Types.ObjectId;
      name?: string;
      category?: string;
      synonyms?: string[];
      relatedSkills?: Array<{ name?: string }>;
    } | null;
    if (!sk?._id || !sk.name) continue;

    competencies.push({
      skillId: sk._id.toString(),
      skillName: sk.name,
      skillCategory: sk.category ?? "General",
      skillSynonyms: sk.synonyms ?? [],
      relatedSkillNames: (sk.relatedSkills ?? [])
        .map((r) => r.name ?? "")
        .filter(Boolean),
      competencyDescription: os.competencyDescription ?? "",
      importanceWeight: os.importanceWeight,
      mandatory: os.mandatory,
      proficiencyExpectation: os.proficiencyExpectation,
    });
  }

  // Merge resume skills + practiced/completed student skill progress (evidence preserved;
  // skills without evidence stay PARTIAL in evaluateSkillGap)
  const combinedSkills: ResumeSkillInput[] = [
    ...(resume.extractedData.skills ?? []).map(
      (s: { name: string; category?: string; evidence?: string }) => ({
        name: s.name,
        category: s.category ?? "General",
        evidence: s.evidence ?? "",
      })
    ),
    ...skillProgressDocs.map((sp) => ({
      name: sp.skillName,
      category: "Student Tracked",
      evidence:
        sp.evidenceReferences?.length > 0
          ? `Student progress (${sp.proficiencyLevel}, ${sp.learningStatus}): ${sp.evidenceReferences.join("; ")}`
          : "",
    })),
  ];

  const evaluation = evaluateSkillGap(combinedSkills, competencies);
  const sectorName =
    (occupation.sector as unknown as { name?: string })?.name ?? "Unknown";

  const saved = await SkillGapAnalysis.create({
    userId,
    resumeId: resume._id,
    occupationId: occupation._id,
    analysisStatus: "completed",
    overallMatchScore: evaluation.overallMatchScore,
    totalCompetencies: evaluation.totalCompetencies,
    matchedCount: evaluation.matchedCount,
    partialCount: evaluation.partialCount,
    missingCount: evaluation.missingCount,
    totalWeight: evaluation.totalWeight,
    weightedScoreSum: evaluation.weightedScoreSum,
    competencyResults: evaluation.competencyResults.map((c) => ({
      ...c,
      skillId: new mongoose.Types.ObjectId(c.skillId),
    })),
    confirmedSkillsSnapshot: combinedSkills.map((s) => ({
      name: s.name,
      category: s.category ?? "General",
      evidence: s.evidence ?? "",
    })),
    occupationSnapshot: {
      title: occupation.title,
      slug: occupation.slug,
      sectorName,
      qpCode: occupation.qpCode,
      qualificationCode: occupation.qualificationCode,
      qualificationTitle: occupation.qualificationTitle,
      nsqfLevel: occupation.nsqfLevel,
      verificationStatus: occupation.verificationStatus,
      sourceName: occupation.sourceInformation?.name,
    },
    resumeSnapshot: {
      originalFileName: resume.originalFileName,
      fileType: resume.fileType,
    },
    scoringMethod: evaluation.scoringMethod,
    scoringExplanation: evaluation.scoringExplanation,
    analyzedAt: new Date(),
  });

  await ProgressActivity.create({
    userId,
    activityType: "reassessment",
    title: `Reassessed skill gap for ${occupation.title}`,
    description: `New match score: ${saved.overallMatchScore}%`,
    relatedResource: { kind: "SkillGapAnalysis", id: saved._id.toString() },
  });

  await createNotificationIfNew({
    userId,
    type: "skill_gap_result",
    title: `Reassessment Complete: ${occupation.title}`,
    message: `Your updated skill-match score is ${saved.overallMatchScore}%.`,
    link: "/progress",
    dedupeKey: `analysis:${saved._id}`,
  });

  const allForOcc = await SkillGapAnalysis.find({
    userId,
    occupationId: occupation._id,
  })
    .sort({ analyzedAt: -1 })
    .limit(20)
    .lean();

  const comparison = compareAnalyses(allForOcc);
  return { analysis: saved, comparison };
}

export async function getProgressOverview(userId: string) {
  const [skills, courses, projects, roadmaps, analyses, activities] =
    await Promise.all([
      StudentSkillProgress.find({ userId }).sort({ updatedAt: -1 }).lean(),
      CourseProgress.find({ userId })
        .populate("courseId", "courseName slug verificationStatus")
        .sort({ updatedAt: -1 })
        .lean(),
      StudentProject.find({ userId }).sort({ updatedAt: -1 }).lean(),
      CareerRoadmap.find({ userId }).sort({ updatedAt: -1 }).lean(),
      SkillGapAnalysis.find({ userId }).sort({ analyzedAt: -1 }).limit(20).lean(),
      ProgressActivity.find({ userId }).sort({ createdAt: -1 }).limit(15).lean(),
    ]);

  const skillsCompleted = skills.filter(
    (s) => s.learningStatus === "Completed" || s.learningStatus === "Practiced"
  ).length;
  const coursesCompleted = courses.filter((c) => c.status === "completed").length;
  const projectsCompleted = projects.filter((p) => p.status === "completed").length;

  const activeRoadmap =
    roadmaps.find((r) => r.status === "active") ?? roadmaps[0] ?? null;

  let roadmapCompletionPct = 0;
  let upcomingMilestones: Array<{
    roadmapId: string;
    occupationTitle: string;
    stageTitle: string;
    milestone: string;
    status: string;
  }> = [];

  if (activeRoadmap && activeRoadmap.stages?.length > 0) {
    const doneStages = activeRoadmap.stages.filter(
      (s: { completionStatus: string }) => s.completionStatus === "completed"
    ).length;
    roadmapCompletionPct = Math.round(
      (doneStages / activeRoadmap.stages.length) * 100
    );

    upcomingMilestones = activeRoadmap.stages
      .filter(
        (s: { completionStatus: string }) => s.completionStatus !== "completed"
      )
      .slice(0, 4)
      .map(
        (s: {
          title: string;
          milestones?: string[];
          completionStatus: string;
        }) => ({
          roadmapId: activeRoadmap._id.toString(),
          occupationTitle: activeRoadmap.occupationTitle,
          stageTitle: s.title,
          milestone: s.milestones?.[0] ?? s.title,
          status: s.completionStatus,
        })
      );
  }

  const latestAnalysis = analyses[0] ?? null;
  const previousSameOcc = latestAnalysis
    ? analyses.find(
        (a) =>
          a._id.toString() !== latestAnalysis._id.toString() &&
          a.occupationId.toString() === latestAnalysis.occupationId.toString()
      ) ?? null
    : null;

  const scoreHistory = [...analyses]
    .reverse()
    .slice(-10)
    .map((a) => ({
      date: new Date(a.analyzedAt).toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
      }),
      score: a.overallMatchScore,
      occupation: a.occupationSnapshot?.title ?? "Role",
    }));

  const skillStatusBreakdown = [
    {
      status: "Not Started",
      count: skills.filter((s) => s.learningStatus === "Not Started").length,
    },
    {
      status: "Learning",
      count: skills.filter((s) => s.learningStatus === "Learning").length,
    },
    {
      status: "Practiced",
      count: skills.filter((s) => s.learningStatus === "Practiced").length,
    },
    {
      status: "Completed",
      count: skills.filter((s) => s.learningStatus === "Completed").length,
    },
  ];

  // Overall progress percentage across tracked items (only if user has any items)
  const totalTracked = skills.length + courses.length + projects.length;
  const overallLearningProgressPct =
    totalTracked > 0
      ? Math.round(
          ((skillsCompleted + coursesCompleted + projectsCompleted) /
            totalTracked) *
            100
        )
      : roadmapCompletionPct;

  return {
    summary: {
      overallLearningProgressPct,
      totalSkillsTracked: skills.length,
      skillsCompletedOrPracticed: skillsCompleted,
      totalCoursesTracked: courses.length,
      coursesCompleted,
      totalProjects: projects.length,
      projectsCompleted,
      roadmapCompletionPct,
      currentSkillMatchScore: latestAnalysis?.overallMatchScore ?? null,
      previousSkillMatchScore: previousSameOcc?.overallMatchScore ?? null,
      latestOccupationId: latestAnalysis?.occupationId?.toString() ?? null,
      latestOccupationTitle:
        latestAnalysis?.occupationSnapshot?.title ?? null,
    },
    analytics: {
      scoreHistory,
      skillStatusBreakdown,
    },
    upcomingMilestones,
    recentActivities: activities,
  };
}
