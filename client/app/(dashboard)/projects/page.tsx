"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/nextjs";
import {
  FolderGit2,
  Plus,
  Trash2,
  ExternalLink,
  Code2,
  Loader2,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { projectsApi, type ApiStudentProject } from "@/services/api-client";

export default function ProjectsPage() {
  const { getToken } = useAuth();
  const [projects, setProjects] = useState<ApiStudentProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [technologies, setTechnologies] = useState("");
  const [relatedSkills, setRelatedSkills] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [status, setStatus] = useState<"planned" | "in_progress" | "completed">("in_progress");
  const [saving, setSaving] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const tok = await getToken();
      if (!tok) return;
      const res = await projectsApi.list(tok);
      setProjects(res.data ?? []);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to load projects.");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) return;
      await projectsApi.create(tok, {
        title: title.trim(),
        description: description.trim() || undefined,
        technologies: technologies.split(",").map((s) => s.trim()).filter(Boolean),
        relatedSkills: relatedSkills.split(",").map((s) => s.trim()).filter(Boolean),
        githubUrl: githubUrl.trim() || undefined,
        liveUrl: liveUrl.trim() || undefined,
        status,
      });
      setTitle("");
      setDescription("");
      setTechnologies("");
      setRelatedSkills("");
      setGithubUrl("");
      setLiveUrl("");
      await loadProjects();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to save project.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(id: string, nextStatus: string) {
    const tok = await getToken();
    if (!tok) return;
    const res = await projectsApi.update(tok, id, { status: nextStatus });
    setProjects((prev) => prev.map((p) => (p._id === id ? res.data : p)));
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this project?")) return;
    const tok = await getToken();
    if (!tok) return;
    await projectsApi.delete(tok, id);
    setProjects((prev) => prev.filter((p) => p._id !== id));
  }

  return (
    <div className="max-w-6xl space-y-6">
      <PageHeader
        badge="PORTFOLIO PROJECTS"
        title="My Practical Projects"
        highlight="Projects"
        description="Record practical projects, connect them to your developing skills, and attach GitHub or live links."
      />

      {err && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {err}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm grid sm:grid-cols-2 gap-3"
      >
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Project Title *"
          className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
          className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
        >
          <option value="planned">Planned</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>
        <input
          value={technologies}
          onChange={(e) => setTechnologies(e.target.value)}
          placeholder="Technologies (comma-separated)"
          className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
        />
        <input
          value={relatedSkills}
          onChange={(e) => setRelatedSkills(e.target.value)}
          placeholder="Related Skills (comma-separated)"
          className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
        />
        <input
          type="url"
          value={githubUrl}
          onChange={(e) => setGithubUrl(e.target.value)}
          placeholder="GitHub URL (https://…)"
          className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
        />
        <input
          type="url"
          value={liveUrl}
          onChange={(e) => setLiveUrl(e.target.value)}
          placeholder="Live URL (https://…)"
          className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
        />
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Project description & outcomes"
          className="sm:col-span-2 rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
        />
        <div className="sm:col-span-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-5 py-2 text-sm font-bold text-white shadow-navy-sm"
          >
            <Plus className="h-4 w-4" /> {saving ? "Saving…" : "Add Project"}
          </button>
        </div>
      </form>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--sb-blue)]" />
        </div>
      ) : projects.length === 0 ? (
        <EmptyState icon={FolderGit2} title="No projects yet" description="Add a practical project above to document your hands-on skills." />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((p) => (
            <div
              key={p._id}
              className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <StatusBadge
                  status={p.status === "completed" ? "success" : p.status === "in_progress" ? "info" : "warning"}
                  label={p.status.replace("_", " ").toUpperCase()}
                />
                <button
                  onClick={() => handleDelete(p._id)}
                  className="p-1 text-gray-400 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div>
                <h3 className="font-extrabold text-[var(--sb-navy)]">{p.title}</h3>
                {p.description && (
                  <p className="text-xs text-[var(--sb-secondary-text)] mt-1 line-clamp-3">
                    {p.description}
                  </p>
                )}
              </div>

              {p.relatedSkills.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {p.relatedSkills.map((sk) => (
                    <span
                      key={sk}
                      className="rounded-full bg-[var(--sb-green)]/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--sb-green)]"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              )}

              {p.technologies.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {p.technologies.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-auto pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                <select
                  value={p.status}
                  onChange={(e) => handleStatusChange(p._id, e.target.value)}
                  className="rounded-lg border border-[var(--sb-navy)] px-2 py-1 text-xs font-bold"
                >
                  <option value="planned">Planned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
                <div className="flex items-center gap-2">
                  {p.githubUrl && (
                    <a href={p.githubUrl} target="_blank" rel="noopener noreferrer" title="GitHub Repository" className="text-[var(--sb-navy)] hover:text-[var(--sb-blue)]">
                      <Code2 className="h-4 w-4" />
                    </a>
                  )}
                  {p.liveUrl && (
                    <a href={p.liveUrl} target="_blank" rel="noopener noreferrer" className="text-[var(--sb-blue)]">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
