"use client";

import { useState, useEffect } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { PieChart, Pie, Cell } from "recharts";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Flag,
  Loader2,
  Route,
  Sparkles,
  FileText,
} from "lucide-react";
import { MetricCard } from "@/components/shared/metric-card";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  analysisApi,
  careerRecommendationsApi,
  roadmapsApi,
  resumesApi,
  type ApiSkillGapAnalysis,
  type ApiCareerRecommendation,
  type ApiCareerRoadmap,
  type ApiResume,
} from "@/services/api-client";

export default function DashboardPage() {
  const { getToken } = useAuth();
  const { user } = useUser();

  const [loading, setLoading] = useState(true);
  const [resumes, setResumes] = useState<ApiResume[]>([]);
  const [analyses, setAnalyses] = useState<ApiSkillGapAnalysis[]>([]);
  const [recommendations, setRecommendations] = useState<ApiCareerRecommendation[]>([]);
  const [roadmaps, setRoadmaps] = useState<ApiCareerRoadmap[]>([]);

  useEffect(() => {
    getToken()
      .then(async (tok) => {
        if (!tok) return;
        const [rRes, aRes, recRes, rmRes] = await Promise.all([
          resumesApi.list(tok).catch(() => ({ data: [] })),
          analysisApi.list(tok).catch(() => ({ data: [] })),
          careerRecommendationsApi.list(tok).catch(() => ({ data: [] })),
          roadmapsApi.list(tok).catch(() => ({ data: [] })),
        ]);
        setResumes(rRes.data ?? []);
        setAnalyses(aRes.data ?? []);
        setRecommendations(recRes.data ?? []);
        setRoadmaps(rmRes.data ?? []);
      })
      .finally(() => setLoading(false));
  }, [getToken]);

  const firstName =
    user?.firstName ??
    user?.emailAddresses?.[0]?.emailAddress?.split("@")[0] ??
    "Student";

  const latestAnalysis = analyses[0] ?? null;
  const latestRec = recommendations[0] ?? null;
  const activeRoadmap = roadmaps.find((r) => r.status === "active") ?? roadmaps[0] ?? null;

  const matchPct = latestAnalysis?.overallMatchScore ?? 0;
  const completedStages =
    activeRoadmap?.stages.filter((s) => s.completionStatus === "completed").length ?? 0;
  const totalStages = activeRoadmap?.stages.length ?? 0;

  const upcomingStages =
    activeRoadmap?.stages.filter((s) => s.completionStatus !== "completed").slice(0, 3) ?? [];

  const nextAction =
    resumes.filter((r) => r.status === "completed").length === 0
      ? {
          label: "Upload & parse your resume",
          href: "/resume",
          desc: "Start by uploading a PDF or DOCX resume to extract your skills.",
        }
      : !latestAnalysis
      ? {
          label: "Run your first Skill Gap Analysis",
          href: "/skill-analysis",
          desc: "Compare your confirmed skills against an occupation from the catalogue.",
        }
      : !activeRoadmap
      ? {
          label: "Generate your Personalized Career Roadmap",
          href: "/roadmap",
          desc: `Build a step-by-step plan for ${latestAnalysis.occupationSnapshot.title}.`,
        }
      : {
          label: "Continue your active roadmap",
          href: "/roadmap",
          desc: `Next stage: ${upcomingStages[0]?.title ?? "Review completed roadmap"}`,
        };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-10 w-10 animate-spin text-[var(--sb-blue)]" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Welcome */}
      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--sb-navy)]">
            Welcome back, {firstName}!
          </h1>
          <p className="text-sm text-[var(--sb-secondary-text)] mt-1">
            {latestAnalysis
              ? `Latest analysis: ${latestAnalysis.occupationSnapshot.title} (${latestAnalysis.overallMatchScore}% match)`
              : "Upload your resume and run a skill-gap analysis to get personalized guidance."}
          </p>
        </div>

        <Link
          href={nextAction.href}
          className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2.5 text-xs font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)]"
        >
          <Sparkles className="h-4 w-4" />
          {nextAction.label}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Skill Match Score"
          value={latestAnalysis ? `${matchPct}%` : "—"}
          color="text-[var(--sb-blue)]"
        />
        <MetricCard
          label="Parsed Resumes"
          value={String(resumes.filter((r) => r.status === "completed").length)}
          color="text-[var(--sb-green)]"
        />
        <MetricCard
          label="Roadmap Progress"
          value={totalStages > 0 ? `${completedStages}/${totalStages}` : "—"}
          color="text-[var(--sb-purple)]"
        />
        <MetricCard
          label="Recommendations"
          value={String(recommendations.length)}
          color="text-[var(--sb-orange)]"
        />
      </div>

      {/* Skill Match + Recommended Next Action */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm">
          <div className="flex items-center justify-between mb-4">
            <p className="label-tech text-[var(--sb-navy)]">Current Skill Match</p>
            <Link
              href="/skill-analysis"
              className="text-xs font-semibold text-[var(--sb-blue)] hover:underline"
            >
              Skill Analysis →
            </Link>
          </div>

          {latestAnalysis ? (
            <div className="flex items-center gap-6">
              <div className="relative">
                <PieChart width={120} height={120}>
                  <Pie
                    data={[{ value: matchPct }, { value: Math.max(0, 100 - matchPct) }]}
                    cx={55}
                    cy={55}
                    innerRadius={38}
                    outerRadius={55}
                    startAngle={90}
                    endAngle={-270}
                    dataKey="value"
                    strokeWidth={0}
                  >
                    <Cell fill="#0878F9" />
                    <Cell fill="#E2E8F0" />
                  </Pie>
                </PieChart>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-xl font-extrabold text-[var(--sb-blue)]">
                    {matchPct}%
                  </span>
                </div>
              </div>
              <div className="space-y-1.5 text-sm">
                <p className="font-bold text-[var(--sb-navy)]">
                  {latestAnalysis.occupationSnapshot.title}
                </p>
                <p className="text-xs text-[var(--sb-green)] font-semibold">
                  ✓ {latestAnalysis.matchedCount} matched
                </p>
                <p className="text-xs text-[var(--sb-orange)] font-semibold">
                  ◐ {latestAnalysis.partialCount} partial
                </p>
                <p className="text-xs text-[var(--sb-red)] font-semibold">
                  ✕ {latestAnalysis.missingCount} missing
                </p>
              </div>
            </div>
          ) : (
            <div className="py-6 text-sm text-[var(--sb-secondary-text)] flex items-center gap-2">
              <FileText className="h-4 w-4" />
              No skill-gap analysis run yet.
            </div>
          )}
        </div>

        {/* Recommended Next Action & Roadmap Progress */}
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-4">
          <div className="flex items-center justify-between">
            <p className="label-tech text-[var(--sb-navy)]">Next Action & Roadmap</p>
            <Link
              href="/roadmap"
              className="text-xs font-semibold text-[var(--sb-blue)] hover:underline"
            >
              Open Roadmap →
            </Link>
          </div>

          <div className="rounded-xl border border-[var(--sb-blue)]/30 bg-[var(--sb-blue)]/5 p-3.5">
            <p className="text-xs font-bold text-[var(--sb-blue)] uppercase">
              Recommended Next Step
            </p>
            <p className="font-bold text-sm text-[var(--sb-navy)] mt-0.5">
              {nextAction.label}
            </p>
            <p className="text-xs text-[var(--sb-secondary-text)] mt-0.5">
              {nextAction.desc}
            </p>
          </div>

          {activeRoadmap && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[var(--sb-navy)]">
                <span className="flex items-center gap-1.5">
                  <Route className="h-3.5 w-3.5 text-[var(--sb-purple)]" />
                  {activeRoadmap.occupationTitle}
                </span>
                <span>
                  {completedStages}/{totalStages} stages
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-gray-200">
                <div
                  className="h-2 rounded-full bg-[var(--sb-green)]"
                  style={{
                    width: `${
                      totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Recommendations + Upcoming Milestones */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-3">
          <div className="flex items-center justify-between">
            <p className="label-tech text-[var(--sb-navy)]">
              Recently Generated Recommendations
            </p>
            <Link
              href="/courses"
              className="text-xs font-semibold text-[var(--sb-blue)] hover:underline"
            >
              View Courses →
            </Link>
          </div>

          {!latestRec || latestRec.recommendedCourses.length === 0 ? (
            <p className="text-sm text-[var(--sb-secondary-text)] py-4">
              No course recommendations generated yet. Visit Recommended Courses to match courses to your skill gaps.
            </p>
          ) : (
            <div className="space-y-2.5">
              {latestRec.recommendedCourses.slice(0, 3).map((rc) => (
                <Link
                  key={rc.courseId}
                  href={`/courses/${rc.courseId}`}
                  className="flex items-start justify-between gap-3 p-3 rounded-xl border border-gray-200 hover:border-[var(--sb-blue)] transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <BookOpen className="h-4 w-4 text-[var(--sb-blue)] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--sb-navy)] truncate">
                        {rc.courseName}
                      </p>
                      <p className="text-xs text-[var(--sb-secondary-text)] line-clamp-1">
                        {rc.reason}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    status="info"
                    label={`${rc.recommendationScore}%`}
                  />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-3">
          <div className="flex items-center justify-between">
            <p className="label-tech text-[var(--sb-navy)]">Upcoming Milestones</p>
            <Link
              href="/roadmap"
              className="text-xs font-semibold text-[var(--sb-blue)] hover:underline"
            >
              Full Timeline →
            </Link>
          </div>

          {upcomingStages.length === 0 ? (
            <p className="text-sm text-[var(--sb-secondary-text)] py-4 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--sb-green)]" />
              {activeRoadmap
                ? "All roadmap stages completed!"
                : "Generate a roadmap to track upcoming milestones."}
            </p>
          ) : (
            <div className="space-y-2.5">
              {upcomingStages.map((st) => (
                <div
                  key={st._id}
                  className="p-3 rounded-xl border border-gray-200 bg-[var(--sb-card)] flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <Flag className="h-4 w-4 text-[var(--sb-purple)] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-[var(--sb-navy)]">
                        Stage {st.stageNumber}: {st.title}
                      </p>
                      <p className="text-xs text-[var(--sb-secondary-text)]">
                        {st.milestones[0] ?? st.estimatedDuration}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    status={st.completionStatus === "in_progress" ? "info" : "warning"}
                    label={st.completionStatus}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
