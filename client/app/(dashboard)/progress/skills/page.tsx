"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { Plus, Trash2, Loader2, Lightbulb, ArrowLeft, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  progressApi,
  occupationsApi,
  type ApiStudentSkillProgress,
  type ApiOccupation,
} from "@/services/api-client";

export default function MySkillsProgressPage() {
  const { getToken } = useAuth();
  const [skills, setSkills] = useState<ApiStudentSkillProgress[]>([]);
  const [occupations, setOccupations] = useState<ApiOccupation[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [skillName, setSkillName] = useState("");
  const [occupationId, setOccupationId] = useState("");
  const [proficiencyLevel, setProficiencyLevel] = useState<"Beginner" | "Intermediate" | "Advanced">("Beginner");
  const [learningStatus, setLearningStatus] = useState<"Not Started" | "Learning" | "Practiced" | "Completed">("Learning");
  const [evidenceText, setEvidenceText] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const tok = await getToken();
      if (!tok) return;
      const [sRes, oRes] = await Promise.all([
        progressApi.listSkills(tok),
        occupationsApi.list({ limit: "50" }).catch(() => ({ data: [] })),
      ]);
      setSkills(sRes.data ?? []);
      setOccupations(oRes.data ?? []);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to load skills.");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!skillName.trim() || saving) return;
    setSaving(true);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) return;
      await progressApi.createSkill(tok, {
        skillName: skillName.trim(),
        occupationId: occupationId || undefined,
        proficiencyLevel,
        learningStatus,
        evidenceReferences: evidenceText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setSkillName("");
      setEvidenceText("");
      await loadData();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to add skill.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate(
    id: string,
    patch: { proficiencyLevel?: string; learningStatus?: string }
  ) {
    const tok = await getToken();
    if (!tok) return;
    const res = await progressApi.updateSkill(tok, id, patch);
    setSkills((prev) => prev.map((s) => (s._id === id ? res.data : s)));
  }

  async function handleDelete(id: string) {
    const tok = await getToken();
    if (!tok) return;
    await progressApi.deleteSkill(tok, id);
    setSkills((prev) => prev.filter((s) => s._id !== id));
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
        badge="SKILL TRACKER"
        title="My Skill Development"
        highlight="Skill"
        description="Track your proficiency, learning status, and supporting evidence for each skill."
      />

      <div className="rounded-xl border-2 border-[var(--sb-orange)] bg-[var(--sb-orange)]/10 px-4 py-3 text-xs text-[var(--sb-navy)] flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 text-[var(--sb-orange)] shrink-0" />
        <span>
          Manual updates are labelled <strong>Student-Reported</strong> and are kept separate from verified qualifications and resume-extracted skills.
        </span>
      </div>

      {err && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {err}
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm grid sm:grid-cols-2 lg:grid-cols-3 gap-3"
      >
        <input
          required
          value={skillName}
          onChange={(e) => setSkillName(e.target.value)}
          placeholder="Skill name (e.g. SQL, React.js) *"
          className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
        />
        <select
          value={occupationId}
          onChange={(e) => setOccupationId(e.target.value)}
          className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
        >
          <option value="">General / All Occupations</option>
          {occupations.map((o) => (
            <option key={o._id} value={o._id}>{o.title}</option>
          ))}
        </select>
        <select
          value={proficiencyLevel}
          onChange={(e) => setProficiencyLevel(e.target.value as typeof proficiencyLevel)}
          className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
        >
          <option value="Beginner">Beginner</option>
          <option value="Intermediate">Intermediate</option>
          <option value="Advanced">Advanced</option>
        </select>
        <select
          value={learningStatus}
          onChange={(e) => setLearningStatus(e.target.value as typeof learningStatus)}
          className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
        >
          <option value="Not Started">Not Started</option>
          <option value="Learning">Learning</option>
          <option value="Practiced">Practiced</option>
          <option value="Completed">Completed</option>
        </select>
        <input
          value={evidenceText}
          onChange={(e) => setEvidenceText(e.target.value)}
          placeholder="Evidence / Project refs (comma-separated)"
          className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-sm font-bold text-white shadow-navy-sm"
        >
          <Plus className="h-4 w-4" /> {saving ? "Adding…" : "Add Skill"}
        </button>
      </form>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--sb-blue)]" />
        </div>
      ) : skills.length === 0 ? (
        <EmptyState icon={Lightbulb} title="No skills tracked yet" description="Add a skill above to track your progress." />
      ) : (
        <div className="space-y-3">
          {skills.map((s) => {
            const occTitle =
              s.occupationId && typeof s.occupationId === "object"
                ? s.occupationId.title
                : "General";
            return (
              <div
                key={s._id}
                className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-4 shadow-navy-sm flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-[var(--sb-navy)]">{s.skillName}</span>
                    <span className="text-xs rounded-full bg-gray-100 px-2.5 py-0.5 font-semibold text-gray-600">
                      {occTitle}
                    </span>
                    <StatusBadge status="info" label="Student-Reported" />
                  </div>
                  {s.previousProficiencyLevel && (
                    <p className="text-xs text-gray-500 mt-1">
                      Previous level: {s.previousProficiencyLevel}
                    </p>
                  )}
                  {s.evidenceReferences.length > 0 && (
                    <p className="text-xs text-[var(--sb-secondary-text)] mt-1">
                      Evidence: {s.evidenceReferences.join(", ")}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={s.proficiencyLevel}
                    onChange={(e) => handleUpdate(s._id, { proficiencyLevel: e.target.value })}
                    className="rounded-lg border border-[var(--sb-navy)] px-2 py-1 text-xs font-semibold"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                  <select
                    value={s.learningStatus}
                    onChange={(e) => handleUpdate(s._id, { learningStatus: e.target.value })}
                    className="rounded-lg border border-[var(--sb-navy)] px-2 py-1 text-xs font-semibold"
                  >
                    <option value="Not Started">Not Started</option>
                    <option value="Learning">Learning</option>
                    <option value="Practiced">Practiced</option>
                    <option value="Completed">Completed</option>
                  </select>
                  <button
                    onClick={() => handleDelete(s._id)}
                    className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
