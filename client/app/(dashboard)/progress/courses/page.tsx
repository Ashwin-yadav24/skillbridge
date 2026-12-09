"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { ArrowLeft, BookOpen, Loader2, Plus, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  progressApi,
  coursesApi,
  type ApiCourseProgress,
  type ApiCourse,
} from "@/services/api-client";

export default function MyCoursesProgressPage() {
  const { getToken } = useAuth();
  const [tracked, setTracked] = useState<ApiCourseProgress[]>([]);
  const [allCourses, setAllCourses] = useState<ApiCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const tok = await getToken();
      if (!tok) return;
      const [tRes, cRes] = await Promise.all([
        progressApi.listCourses(tok),
        coursesApi.list({ limit: "50" }).catch(() => ({ data: [] })),
      ]);
      setTracked(tRes.data ?? []);
      setAllCourses(cRes.data ?? []);
      if (cRes.data?.length && !selectedCourseId) {
        setSelectedCourseId(cRes.data[0]._id);
      }
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to load course progress.");
    } finally {
      setLoading(false);
    }
  }, [getToken, selectedCourseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseId) return;
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) return;
      await progressApi.createCourse(tok, {
        courseId: selectedCourseId,
        status: "saved",
        progressPercentage: 0,
      });
      await loadData();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Could not save course.");
    }
  }

  async function handleUpdate(
    id: string,
    patch: { status?: string; progressPercentage?: number }
  ) {
    const tok = await getToken();
    if (!tok) return;
    await progressApi.updateCourse(tok, id, patch);
    await loadData();
  }

  return (
    <div className="max-w-5xl space-y-6">
      <Link
        href="/progress"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--sb-secondary-text)] hover:text-[var(--sb-navy)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Progress Dashboard
      </Link>

      <PageHeader
        badge="COURSE TRACKER"
        title="My Course Progress"
        highlight="Course"
        description="Save courses, track completion percentages, and record completion evidence."
      />

      <div className="rounded-xl border-2 border-[var(--sb-orange)] bg-[var(--sb-orange)]/10 px-4 py-3 text-xs text-[var(--sb-navy)] flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 text-[var(--sb-orange)] shrink-0" />
        <span>
          Marking a course completed records <strong>Student-Reported Completion</strong> — it does not imply official PMKVY certification.
        </span>
      </div>

      {err && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {err}
        </div>
      )}

      <form
        onSubmit={handleSaveCourse}
        className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-4 shadow-navy-sm flex flex-wrap gap-3"
      >
        <select
          value={selectedCourseId}
          onChange={(e) => setSelectedCourseId(e.target.value)}
          className="flex-1 min-w-56 rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm font-semibold"
        >
          {allCourses.map((c) => (
            <option key={c._id} value={c._id}>{c.courseName}</option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-sm font-bold text-white shadow-navy-sm"
        >
          <Plus className="h-4 w-4" /> Save Course
        </button>
      </form>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--sb-blue)]" />
        </div>
      ) : tracked.length === 0 ? (
        <EmptyState icon={BookOpen} title="No tracked courses" description="Save a course above to start tracking your progress." />
      ) : (
        <div className="space-y-3">
          {tracked.map((cp) => (
            <div
              key={cp._id}
              className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link
                    href={`/courses/${cp.courseId?._id}`}
                    className="font-extrabold text-[var(--sb-navy)] hover:underline"
                  >
                    {cp.courseId?.courseName ?? "Course"}
                  </Link>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    <StatusBadge
                      status={cp.status === "completed" ? "success" : cp.status === "in_progress" ? "info" : "warning"}
                      label={cp.status.replace("_", " ").toUpperCase()}
                    />
                    <StatusBadge status="demo" label="Student-Reported" />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={cp.status}
                    onChange={(e) => handleUpdate(cp._id, { status: e.target.value })}
                    className="rounded-lg border border-[var(--sb-navy)] px-2.5 py-1 text-xs font-bold"
                  >
                    <option value="saved">Saved</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={cp.progressPercentage}
                    onChange={(e) =>
                      handleUpdate(cp._id, {
                        progressPercentage: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-20 rounded-lg border border-[var(--sb-navy)] px-2 py-1 text-xs font-bold"
                  />
                  <span className="text-xs font-bold">%</span>
                </div>
              </div>

              <div className="h-2 w-full rounded-full bg-gray-200">
                <div
                  className="h-2 rounded-full bg-[var(--sb-green)] transition-all"
                  style={{ width: `${cp.progressPercentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
