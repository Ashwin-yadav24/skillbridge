"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  TrendingUp,
  RefreshCw,
  Loader2,
  ArrowRight,
  Flag,
  Clock,
  CheckCircle2,
  FolderGit2,
  BookOpen,
  Lightbulb,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/shared/metric-card";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  progressApi,
  type ApiProgressOverview,
  type ApiAnalysisComparison,
} from "@/services/api-client";

export default function ProgressPage() {
  const { getToken } = useAuth();
  const [overview, setOverview] = useState<ApiProgressOverview | null>(null);
  const [comparison, setComparison] = useState<ApiAnalysisComparison | null>(null);
  const [loading, setLoading] = useState(true);
  const [reassessing, setReassessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const tok = await getToken();
      if (!tok) return;
      const res = await progressApi.getOverview(tok);
      setOverview(res.data);

      const occId = res.data.summary.latestOccupationId;
      if (occId) {
        const compRes = await progressApi.getComparison(tok, occId).catch(() => null);
        setComparison(compRes?.data ?? null);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load progress overview.");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function handleReassess() {
    const occId = overview?.summary.latestOccupationId;
    if (!occId || reassessing) return;
    setReassessing(true);
    setError(null);
    try {
      const tok = await getToken();
      if (!tok) return;
      const res = await progressApi.reassess(tok, occId);
      setComparison(res.data.comparison);
      await loadOverview();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Reassessment failed.");
    } finally {
      setReassessing(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-10 w-10 animate-spin text-[var(--sb-blue)]" />
      </div>
    );
  }

  const s = overview?.summary;

  return (
    <div className="max-w-7xl space-y-6">
      <PageHeader
        badge="LEARNING PROGRESS"
        title="Progress & Reassessment Dashboard"
        highlight="Progress"
        description="Track your skill development, course completions, practical projects, and skill-gap improvements over time."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/progress/skills"
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[var(--sb-navy)] bg-white px-3 py-2 text-xs font-bold text-[var(--sb-navy)] hover:bg-gray-50"
            >
              <Lightbulb className="h-3.5 w-3.5 text-[var(--sb-blue)]" /> My Skills
            </Link>
            <Link
              href="/progress/courses"
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[var(--sb-navy)] bg-white px-3 py-2 text-xs font-bold text-[var(--sb-navy)] hover:bg-gray-50"
            >
              <BookOpen className="h-3.5 w-3.5 text-[var(--sb-green)]" /> My Courses
            </Link>
            <Link
              href="/projects"
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[var(--sb-navy)] bg-white px-3 py-2 text-xs font-bold text-[var(--sb-navy)] hover:bg-gray-50"
            >
              <FolderGit2 className="h-3.5 w-3.5 text-[var(--sb-purple)]" /> My Projects
            </Link>
          </div>
        }
      />

      {error && (
        <div className="rounded-xl border-2 border-[var(--sb-red)] bg-[var(--sb-red)]/10 px-4 py-3 text-sm font-semibold text-[var(--sb-red)]">
          {error}
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard
          label="Overall Progress"
          value={`${s?.overallLearningProgressPct ?? 0}%`}
          color="text-[var(--sb-blue)]"
        />
        <MetricCard
          label="Skills Practiced/Done"
          value={`${s?.skillsCompletedOrPracticed ?? 0}/${s?.totalSkillsTracked ?? 0}`}
          color="text-[var(--sb-green)]"
        />
        <MetricCard
          label="Courses Completed"
          value={`${s?.coursesCompleted ?? 0}/${s?.totalCoursesTracked ?? 0}`}
          color="text-[var(--sb-purple)]"
        />
        <MetricCard
          label="Projects Completed"
          value={`${s?.projectsCompleted ?? 0}/${s?.totalProjects ?? 0}`}
          color="text-[var(--sb-orange)]"
        />
        <MetricCard
          label="Roadmap Completion"
          value={`${s?.roadmapCompletionPct ?? 0}%`}
          color="text-[var(--sb-navy)]"
        />
      </div>

      {/* Skill-Gap Reassessment & Comparison */}
      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="label-tech text-xs text-[var(--sb-blue)]">
              SKILL-GAP REASSESSMENT & COMPARISON
            </p>
            <h2 className="text-lg font-extrabold text-[var(--sb-navy)]">
              {s?.latestOccupationTitle ?? "No occupation analyzed yet"}
            </h2>
          </div>

          {s?.latestOccupationId ? (
            <button
              type="button"
              disabled={reassessing}
              onClick={handleReassess}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-xs font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)] disabled:opacity-50"
            >
              {reassessing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Reassess Skill Gap Now
            </button>
          ) : (
            <Link
              href="/skill-analysis"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--sb-blue)] hover:underline"
            >
              Run Initial Skill Analysis <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {comparison && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-gray-200 bg-[var(--sb-card)] p-4">
                <p className="label-tech text-[10px] text-gray-500">Previous Score</p>
                <p className="text-2xl font-extrabold text-[var(--sb-navy)]">
                  {comparison.previousScore !== null ? `${comparison.previousScore}%` : "—"}
                </p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-[var(--sb-card)] p-4">
                <p className="label-tech text-[10px] text-gray-500">Current Score</p>
                <p className="text-2xl font-extrabold text-[var(--sb-blue)]">
                  {comparison.currentScore}%
                </p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-[var(--sb-card)] p-4">
                <p className="label-tech text-[10px] text-gray-500">Change</p>
                <p
                  className={`text-2xl font-extrabold ${
                    (comparison.scoreDifference ?? 0) >= 0
                      ? "text-[var(--sb-green)]"
                      : "text-[var(--sb-red)]"
                  }`}
                >
                  {comparison.scoreDifference !== null
                    ? `${comparison.scoreDifference >= 0 ? "+" : ""}${comparison.scoreDifference}%`
                    : "First Run"}
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-[var(--sb-green)]/30 bg-[var(--sb-green)]/5 p-3">
                <p className="font-bold text-[var(--sb-green)] mb-1">
                  Newly Matched ({comparison.newlyMatchedSkills.length})
                </p>
                <p className="text-[var(--sb-navy)]">
                  {comparison.newlyMatchedSkills.join(", ") || "None yet"}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--sb-blue)]/30 bg-[var(--sb-blue)]/5 p-3">
                <p className="font-bold text-[var(--sb-blue)] mb-1">
                  Improved ({comparison.improvedSkills.length})
                </p>
                <p className="text-[var(--sb-navy)]">
                  {comparison.improvedSkills.join(", ") || "None yet"}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--sb-orange)]/30 bg-[var(--sb-orange)]/5 p-3">
                <p className="font-bold text-[var(--sb-orange)] mb-1">
                  Remaining Gaps ({comparison.stillMissingSkills.length})
                </p>
                <p className="text-[var(--sb-navy)]">
                  {comparison.stillMissingSkills.join(", ") || "None"}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Analytics Charts (real DB records only) */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm">
          <p className="label-tech text-[var(--sb-navy)] mb-4">
            Skill-Gap Score History
          </p>
          {(overview?.analytics.scoreHistory.length ?? 0) === 0 ? (
            <p className="text-sm text-[var(--sb-secondary-text)] py-10 text-center">
              No analysis history yet. Run a skill-gap analysis to plot your progress.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={overview!.analytics.scoreHistory}>
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748B" }} />
                <Tooltip formatter={(v) => [`${v}%`, "Match Score"]} />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#0878F9"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm">
          <p className="label-tech text-[var(--sb-navy)] mb-4">
            Skill Development Breakdown
          </p>
          {(overview?.summary.totalSkillsTracked ?? 0) === 0 ? (
            <p className="text-sm text-[var(--sb-secondary-text)] py-10 text-center">
              No skills tracked yet.{" "}
              <Link href="/progress/skills" className="text-[var(--sb-blue)] font-bold underline">
                Add skills in My Skills →
              </Link>
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={overview!.analytics.skillStatusBreakdown} barSize={28}>
                <XAxis dataKey="status" tick={{ fontSize: 11, fill: "#64748B" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                <Tooltip />
                <Bar dataKey="count" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Upcoming Milestones + Recent Activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-3">
          <div className="flex items-center justify-between">
            <p className="label-tech text-[var(--sb-navy)]">Upcoming Milestones</p>
            <Link href="/roadmap" className="text-xs font-bold text-[var(--sb-blue)] hover:underline">
              Open Roadmap →
            </Link>
          </div>
          {(overview?.upcomingMilestones.length ?? 0) === 0 ? (
            <p className="text-sm text-[var(--sb-secondary-text)] py-4 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--sb-green)]" />
              No pending roadmap milestones.
            </p>
          ) : (
            <div className="space-y-2">
              {overview!.upcomingMilestones.map((m, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-gray-200 bg-[var(--sb-card)] p-3 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2">
                    <Flag className="h-4 w-4 text-[var(--sb-purple)] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-[var(--sb-navy)]">{m.stageTitle}</p>
                      <p className="text-xs text-[var(--sb-secondary-text)]">{m.milestone}</p>
                    </div>
                  </div>
                  <StatusBadge status="info" label={m.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[var(--sb-blue)]" />
            <p className="label-tech text-[var(--sb-navy)]">Recent Activity</p>
          </div>
          {(overview?.recentActivities.length ?? 0) === 0 ? (
            <p className="text-sm text-[var(--sb-secondary-text)] py-4">
              No learning activity recorded yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {overview!.recentActivities.map((a) => (
                <div
                  key={a._id}
                  className="rounded-xl border border-gray-200 p-3 flex items-start justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[var(--sb-navy)]">{a.title}</p>
                    {a.description && (
                      <p className="text-[var(--sb-secondary-text)]">{a.description}</p>
                    )}
                  </div>
                  <span className="text-[10px] text-gray-400 shrink-0 flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {new Date(a.createdAt).toLocaleDateString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
