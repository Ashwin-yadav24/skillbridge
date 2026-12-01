"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  Loader2,
  BookOpen,
  Lightbulb,
  Sparkles,
  Clock,
  Trash2,
  CheckSquare,
  Square,
  Flag,
  Info,
  Route,
  ArrowRight,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  analysisApi,
  roadmapsApi,
  type ApiSkillGapAnalysis,
  type ApiCareerRoadmap,
  type ApiRoadmapStage,
} from "@/services/api-client";

function StageCard({
  stage,
  isLast,
  updating,
  onStatusChange,
  onToggleTask,
}: {
  stage: ApiRoadmapStage;
  isLast: boolean;
  updating: boolean;
  onStatusChange: (status: "pending" | "in_progress" | "completed") => void;
  onToggleTask: (taskIdx: number, completed: boolean) => void;
}) {
  const cfg =
    stage.completionStatus === "completed"
      ? {
          icon: CheckCircle2,
          color: "text-[var(--sb-green)]",
          border: "border-[var(--sb-green)]",
          bg: "bg-[var(--sb-green)]",
        }
      : stage.completionStatus === "in_progress"
      ? {
          icon: Loader2,
          color: "text-[var(--sb-blue)]",
          border: "border-[var(--sb-blue)]",
          bg: "bg-[var(--sb-blue)]",
        }
      : {
          icon: Circle,
          color: "text-gray-400",
          border: "border-gray-200",
          bg: "bg-gray-400",
        };

  return (
    <div className="flex gap-5">
      {/* Timeline line */}
      <div className="flex flex-col items-center">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 ${cfg.border} bg-white shadow-navy-sm`}
        >
          <cfg.icon
            className={`h-5 w-5 ${cfg.color} ${
              stage.completionStatus === "in_progress" ? "animate-spin" : ""
            }`}
          />
        </div>
        {!isLast && (
          <div
            className={`mt-2 w-0.5 flex-1 min-h-8 ${
              stage.completionStatus === "completed"
                ? "bg-[var(--sb-green)]"
                : "bg-gray-200"
            }`}
          />
        )}
      </div>

      {/* Content */}
      <div
        className={`flex-1 rounded-xl border-2 p-5 mb-5 ${cfg.border} bg-white shadow-navy-sm space-y-4`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="label-tech text-[10px] text-[var(--sb-blue)]">
              STAGE {stage.stageNumber} • {stage.estimatedDuration}
            </span>
            <h3 className="font-extrabold text-[var(--sb-navy)] text-base mt-0.5">
              {stage.title}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <select
              disabled={updating}
              value={stage.completionStatus}
              onChange={(e) =>
                onStatusChange(
                  e.target.value as "pending" | "in_progress" | "completed"
                )
              }
              className="rounded-lg border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-2.5 py-1 text-xs font-bold text-[var(--sb-navy)]"
            >
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>

        <p className="text-sm text-[var(--sb-secondary-text)] leading-relaxed">
          {stage.description}
        </p>

        {/* Skills */}
        {stage.skills.length > 0 && (
          <div>
            <div className="flex items-center gap-1.5 mb-1.5 text-xs font-bold text-[var(--sb-navy)]">
              <Lightbulb className="h-3.5 w-3.5 text-[var(--sb-blue)]" /> Skills to Develop
            </div>
            <div className="flex flex-wrap gap-1.5">
              {stage.skills.map((s) => (
                <span
                  key={s}
                  className="rounded-full bg-[var(--sb-blue)]/10 px-2.5 py-0.5 text-xs font-semibold text-[var(--sb-blue)]"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Recommended DB Courses */}
        {stage.recommendedCourses.length > 0 && (
          <div>
            <div className="flex items-center gap-1.5 mb-1.5 text-xs font-bold text-[var(--sb-navy)]">
              <BookOpen className="h-3.5 w-3.5 text-[var(--sb-green)]" /> Recommended Courses
            </div>
            <div className="flex flex-wrap gap-2">
              {stage.recommendedCourses.map((c) => (
                <Link
                  key={c.courseId}
                  href={`/courses/${c.courseId}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--sb-green)]/40 bg-[var(--sb-green)]/5 px-3 py-1 text-xs font-bold text-[var(--sb-navy)] hover:border-[var(--sb-blue)]"
                >
                  {c.courseName}
                  <span className="text-[10px] uppercase text-gray-500">
                    ({c.verificationStatus})
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Practical Tasks */}
        {stage.practicalTasks.length > 0 && (
          <div>
            <p className="text-xs font-bold text-[var(--sb-navy)] mb-1.5">
              Practical Tasks
            </p>
            <div className="space-y-1.5">
              {stage.practicalTasks.map((t, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={updating}
                  onClick={() => onToggleTask(idx, !t.completed)}
                  className="w-full text-left flex items-start gap-2 rounded-lg border border-gray-200 bg-[var(--sb-card)] px-3 py-2 text-xs hover:border-[var(--sb-navy)] transition-colors"
                >
                  {t.completed ? (
                    <CheckSquare className="h-4 w-4 text-[var(--sb-green)] shrink-0 mt-0.5" />
                  ) : (
                    <Square className="h-4 w-4 text-gray-400 shrink-0 mt-0.5" />
                  )}
                  <span
                    className={
                      t.completed
                        ? "line-through text-gray-400"
                        : "text-[var(--sb-navy)] font-medium"
                    }
                  >
                    {t.title}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Milestones */}
        {stage.milestones.length > 0 && (
          <div className="pt-2 border-t border-gray-100">
            <div className="flex items-center gap-1.5 mb-1 text-xs font-bold text-[var(--sb-navy)]">
              <Flag className="h-3.5 w-3.5 text-[var(--sb-purple)]" /> Milestones
            </div>
            <ul className="space-y-0.5 text-xs text-[var(--sb-secondary-text)]">
              {stage.milestones.map((m, i) => (
                <li key={i}>• {m}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export default function RoadmapPage() {
  const { getToken } = useAuth();
  const [analyses, setAnalyses] = useState<ApiSkillGapAnalysis[]>([]);
  const [roadmaps, setRoadmaps] = useState<ApiCareerRoadmap[]>([]);
  const [activeRoadmap, setActiveRoadmap] = useState<ApiCareerRoadmap | null>(null);

  const [selectedAnalysisId, setSelectedAnalysisId] = useState("");
  const [careerGoal, setCareerGoal] = useState("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [updatingStage, setUpdatingStage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const tok = await getToken();
      if (!tok) return;
      const [aRes, rRes] = await Promise.all([
        analysisApi.list(tok),
        roadmapsApi.list(tok),
      ]);
      const aList = aRes.data ?? [];
      const rList = rRes.data ?? [];
      setAnalyses(aList);
      setRoadmaps(rList);
      if (aList.length > 0) setSelectedAnalysisId(aList[0]._id);
      if (rList.length > 0) setActiveRoadmap(rList[0]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load roadmaps.");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (generating || !selectedAnalysisId) return;
    setGenerating(true);
    setError(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Sign in required.");
      const res = await roadmapsApi.generate(tok, {
        analysisId: selectedAnalysisId,
        careerGoal: careerGoal.trim() || undefined,
      });
      setActiveRoadmap(res.data);
      setRoadmaps((prev) => [res.data, ...prev]);
      setCareerGoal("");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to generate roadmap.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleStageUpdate(
    stageId: string,
    body: {
      completionStatus?: "pending" | "in_progress" | "completed";
      taskIndex?: number;
      taskCompleted?: boolean;
    }
  ) {
    if (!activeRoadmap) return;
    setUpdatingStage(true);
    try {
      const tok = await getToken();
      if (!tok) return;
      const res = await roadmapsApi.updateStage(
        tok,
        activeRoadmap._id,
        stageId,
        body
      );
      setActiveRoadmap(res.data);
      setRoadmaps((prev) =>
        prev.map((r) => (r._id === res.data._id ? res.data : r))
      );
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to update stage.");
    } finally {
      setUpdatingStage(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this roadmap?")) return;
    const tok = await getToken();
    if (!tok) return;
    await roadmapsApi.delete(tok, id);
    const remaining = roadmaps.filter((r) => r._id !== id);
    setRoadmaps(remaining);
    if (activeRoadmap?._id === id) {
      setActiveRoadmap(remaining[0] ?? null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-10 w-10 animate-spin text-[var(--sb-blue)]" />
      </div>
    );
  }

  const completedCount =
    activeRoadmap?.stages.filter((s) => s.completionStatus === "completed")
      .length ?? 0;
  const totalStages = activeRoadmap?.stages.length ?? 0;
  const progressPct = totalStages > 0 ? Math.round((completedCount / totalStages) * 100) : 0;

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader
        badge="CAREER ROADMAP"
        title="Personalized Career Roadmap"
        highlight="Career"
        description="Generate a step-by-step learning plan tailored to your skill-gap analysis and track stage completion."
      />

      {error && (
        <div className="rounded-xl border-2 border-[var(--sb-red)] bg-[var(--sb-red)]/10 px-4 py-3 text-sm font-semibold text-[var(--sb-red)]">
          {error}
        </div>
      )}

      {/* Generator Card */}
      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[var(--sb-blue)]" />
          <h2 className="font-extrabold text-[var(--sb-navy)]">
            Generate New Roadmap
          </h2>
        </div>

        {analyses.length === 0 ? (
          <EmptyState
            icon={Route}
            title="Run a Skill Gap Analysis first"
            description="We need your skill-gap analysis to build a personalized roadmap."
            action={
              <Link
                href="/skill-analysis"
                className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-xs font-bold text-white"
              >
                Go to Skill Analysis <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
        ) : (
          <form onSubmit={handleGenerate} className="grid sm:grid-cols-3 gap-3">
            <select
              value={selectedAnalysisId}
              onChange={(e) => setSelectedAnalysisId(e.target.value)}
              className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-2 text-sm font-semibold text-[var(--sb-navy)]"
            >
              {analyses.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.occupationSnapshot?.title ?? "Analysis"} ({a.overallMatchScore}% match)
                </option>
              ))}
            </select>

            <input
              value={careerGoal}
              onChange={(e) => setCareerGoal(e.target.value)}
              placeholder="Optional career goal (e.g. Junior Backend Dev in 3 months)"
              className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-2 text-sm text-[var(--sb-navy)]"
            />

            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-sm font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)] disabled:opacity-50"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Generating…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Generate Roadmap
                </>
              )}
            </button>
          </form>
        )}
      </div>

      {/* Saved Roadmaps Switcher */}
      {roadmaps.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="label-tech text-xs text-[var(--sb-secondary-text)]">
            Saved Roadmaps:
          </span>
          {roadmaps.map((r) => (
            <div key={r._id} className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveRoadmap(r)}
                className={`rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition-colors ${
                  activeRoadmap?._id === r._id
                    ? "border-[var(--sb-navy)] bg-[var(--sb-navy)] text-white"
                    : "border-gray-200 bg-white text-[var(--sb-navy)] hover:border-[var(--sb-navy)]"
                }`}
              >
                {r.occupationTitle} ({r.currentMatchScore}%)
              </button>
              <button
                type="button"
                onClick={() => handleDelete(r._id)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-red-500"
                title="Delete roadmap"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Active Roadmap */}
      {activeRoadmap && (
        <div className="space-y-5">
          {/* Summary */}
          <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <StatusBadge
                    status={activeRoadmap.status === "completed" ? "success" : "info"}
                    label={activeRoadmap.status.toUpperCase()}
                  />
                  <span className="text-[10px] rounded-full bg-gray-100 px-2.5 py-0.5 font-semibold text-gray-600">
                    {activeRoadmap.generatedBy}
                  </span>
                </div>
                <h2 className="text-xl font-extrabold text-[var(--sb-navy)]">
                  {activeRoadmap.careerGoal}
                </h2>
                <p className="text-xs text-[var(--sb-secondary-text)] mt-0.5">
                  Target Role: <strong>{activeRoadmap.occupationTitle}</strong> •
                  Current Match: <strong>{activeRoadmap.currentMatchScore}%</strong>
                </p>
              </div>

              <div className="text-right">
                <p className="label-tech text-xs text-[var(--sb-secondary-text)]">
                  Progress
                </p>
                <p className="text-lg font-extrabold text-[var(--sb-green)]">
                  {completedCount}/{totalStages} stages ({progressPct}%)
                </p>
              </div>
            </div>

            <div className="h-2.5 w-full rounded-full bg-gray-200">
              <div
                className="h-2.5 rounded-full bg-[var(--sb-green)] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--sb-secondary-text)] pt-2 border-t border-gray-100">
              <span className="flex items-center gap-1.5 font-semibold">
                <Clock className="h-3.5 w-3.5 text-[var(--sb-blue)]" />
                {activeRoadmap.estimatedDuration}
              </span>
              <span>{activeRoadmap.completionCriteria}</span>
            </div>

            <p className="text-[11px] text-gray-500 flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 shrink-0" />
              {activeRoadmap.durationDisclaimer}
            </p>
          </div>

          {/* Stages Timeline */}
          <div>
            {activeRoadmap.stages.map((st, idx) => (
              <StageCard
                key={st._id}
                stage={st}
                isLast={idx === activeRoadmap.stages.length - 1}
                updating={updatingStage}
                onStatusChange={(status) =>
                  handleStageUpdate(st._id, { completionStatus: status })
                }
                onToggleTask={(taskIndex, taskCompleted) =>
                  handleStageUpdate(st._id, { taskIndex, taskCompleted })
                }
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
