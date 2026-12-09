"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import {
  BookOpen,
  Plus,
  Trash2,
  Upload,
  History,
  Search,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Link2,
  ExternalLink,
} from "lucide-react";
import { OFFICIAL_PORTALS, type ExternalPortalType } from "@/lib/official-portals";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  adminCoursesApi,
  adminOccupationsApi,
  type ApiCourse,
} from "@/services/api-client";

export default function AdminCoursesPage() {
  const { getToken } = useAuth();
  const [tab, setTab] = useState<"list" | "import" | "history">("list");
  const [courses, setCourses] = useState<ApiCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [err, setErr] = useState<string | null>(null);

  // Quick Add Course state
  const [showAdd, setShowAdd] = useState(false);
  const [courseName, setCourseName] = useState("");
  const [sector, setSector] = useState("");
  const [nsqfLevel, setNsqfLevel] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [saving, setSaving] = useState(false);

  // Import state
  const [file, setFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<Record<string, unknown> | null>(null);

  // Portal Link Management state
  const [editingPortalCourse, setEditingPortalCourse] = useState<ApiCourse | null>(null);
  const [portalType, setPortalType] = useState<ExternalPortalType>("SIDH");
  const [portalName, setPortalName] = useState("");
  const [portalUrl, setPortalUrl] = useState("");
  const [portalVerified, setPortalVerified] = useState(false);
  const [savingPortal, setSavingPortal] = useState(false);

  function openPortalEditor(course: ApiCourse) {
    setEditingPortalCourse(course);
    const defaultType = course.externalPortalType ?? "SIDH";
    setPortalType(defaultType);
    setPortalName(
      course.externalPortalName ??
        (defaultType !== "OTHER" ? OFFICIAL_PORTALS[defaultType].name : "")
    );
    setPortalUrl(
      course.externalPortalUrl ??
        (defaultType !== "OTHER" ? OFFICIAL_PORTALS[defaultType].url : "")
    );
    setPortalVerified(Boolean(course.externalLinkVerified));
    setErr(null);
  }

  async function handleSavePortal(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPortalCourse) return;
    setSavingPortal(true);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Authentication required");
      await adminCoursesApi.updatePortalLink(tok, editingPortalCourse._id, {
        externalPortalType: portalType,
        externalPortalName: portalName.trim() || undefined,
        externalPortalUrl: portalUrl.trim() || undefined,
        externalLinkVerified: portalVerified,
      });
      setEditingPortalCourse(null);
      await loadCourses();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to update portal link");
    } finally {
      setSavingPortal(false);
    }
  }
  const [importing, setImporting] = useState(false);
  const [history, setHistory] = useState<unknown[]>([]);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) return;
      const params: Record<string, string> = { limit: "30" };
      if (search) params.search = search;
      const res = await adminCoursesApi.list(tok, params);
      setCourses(res.data ?? []);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to load courses.");
    } finally {
      setLoading(false);
    }
  }, [getToken, search]);

  useEffect(() => {
    if (tab === "list") loadCourses();
  }, [tab, loadCourses]);

  useEffect(() => {
    if (tab !== "history") return;
    getToken().then((tok) => {
      if (!tok) return;
      adminOccupationsApi.getImportHistory(tok).then((r) => setHistory(r.data ?? []));
    });
  }, [tab, getToken]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Sign in required.");
      await adminCoursesApi.create(tok, {
        courseName,
        sector,
        nsqfLevel: nsqfLevel ? parseInt(nsqfLevel, 10) : undefined,
        skillsCovered: skillsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        verificationStatus: "pending",
      });
      setCourseName("");
      setSector("");
      setNsqfLevel("");
      setSkillsText("");
      setShowAdd(false);
      loadCourses();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Create failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(id: string) {
    if (!confirm("Deactivate this course?")) return;
    const tok = await getToken();
    if (!tok) return;
    await adminCoursesApi.deactivate(tok, id);
    loadCourses();
  }

  async function handleImport(preview: boolean) {
    if (!file) return;
    setImporting(true);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Sign in required.");
      const res = await adminCoursesApi.import(tok, file, preview);
      setPreviewData(res.data as Record<string, unknown>);
      if (!preview) loadCourses();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="max-w-6xl space-y-6">
      <PageHeader
        badge="ADMIN"
        title="Course Catalogue Management"
        highlight="Course"
        description="Manage courses, map skills, verify sources, and import CSV/JSON/Excel datasets."
        actions={
          <Link href="/admin" className="text-xs font-semibold text-[var(--sb-secondary-text)] underline">
            ← Admin Home
          </Link>
        }
      />

      <div className="flex items-start gap-3 rounded-xl border-2 border-[var(--sb-orange)] bg-[var(--sb-orange)]/10 px-5 py-3 text-sm">
        <AlertTriangle className="h-5 w-5 text-[var(--sb-orange)] shrink-0 mt-0.5" />
        <span>
          <strong>Provenance rule:</strong> Only mark courses as verified when backed by NSDC/NQR/SIDH documentation.
        </span>
      </div>

      {err && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {err}
        </div>
      )}

      <div className="flex gap-1 rounded-xl border-2 border-[var(--sb-navy)] bg-white p-1 w-fit">
        {[
          { id: "list", label: "Courses", icon: <BookOpen className="h-4 w-4" /> },
          { id: "import", label: "Import", icon: <Upload className="h-4 w-4" /> },
          { id: "history", label: "History", icon: <History className="h-4 w-4" /> },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as "list" | "import" | "history")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold ${
              tab === t.id ? "bg-[var(--sb-navy)] text-white" : "text-[var(--sb-secondary-text)]"
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab === "list" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search courses…"
                className="w-full rounded-xl border-2 border-[var(--sb-navy)] bg-white pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <button
              onClick={() => setShowAdd(!showAdd)}
              className="flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-sm font-bold text-white shadow-navy-sm"
            >
              <Plus className="h-4 w-4" /> Add Course
            </button>
          </div>

          {showAdd && (
            <form
              onSubmit={handleCreate}
              className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 grid sm:grid-cols-2 gap-3"
            >
              <input
                required
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="Course Name *"
                className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
              />
              <input
                required
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                placeholder="Sector * (e.g. IT-ITeS)"
                className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
              />
              <input
                type="number"
                min="1"
                max="10"
                value={nsqfLevel}
                onChange={(e) => setNsqfLevel(e.target.value)}
                placeholder="NSQF Level (1-10)"
                className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
              />
              <input
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="Skills (comma-separated)"
                className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
              />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-green)] px-5 py-2 text-sm font-bold text-white"
                >
                  {saving ? "Saving…" : "Save Course"}
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-[var(--sb-blue)]" />
            </div>
          ) : courses.length === 0 ? (
            <EmptyState icon={BookOpen} title="No courses found" description="Add a course or import a dataset." />
          ) : (
            <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white overflow-hidden shadow-navy-sm">
              <table className="w-full text-sm">
                <thead className="border-b-2 border-[var(--sb-navy)] bg-[var(--sb-cream)]">
                  <tr>
                    <th className="text-left px-4 py-3 font-bold">Course</th>
                    <th className="text-left px-4 py-3 font-bold">Sector</th>
                    <th className="text-left px-4 py-3 font-bold">NSQF</th>
                    <th className="text-left px-4 py-3 font-bold">Status</th>
                    <th className="text-left px-4 py-3 font-bold">Portal</th>
                    <th className="text-left px-4 py-3 font-bold">Active</th>
                    <th className="text-right px-4 py-3 font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {courses.map((c) => (
                    <tr key={c._id}>
                      <td className="px-4 py-3 font-bold">{c.courseName}</td>
                      <td className="px-4 py-3">{typeof c.sector === "object" ? c.sector.name : c.sector}</td>
                      <td className="px-4 py-3">{c.nsqfLevel ?? "—"}</td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          status={c.verificationStatus === "verified" ? "success" : c.verificationStatus === "demo" ? "demo" : "info"}
                          label={c.verificationStatus}
                        />
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-semibold text-[var(--sb-navy)]">
                          {c.externalPortalType ?? "SIDH"}
                        </div>
                        <div className="text-[10px] text-[var(--sb-secondary-text)]">
                          {c.externalLinkVerified ? "Verified link" : "General / Unverified"}
                        </div>
                        {c.externalLinkLastVerifiedAt && (
                          <div className="text-[10px] text-gray-400">
                            {new Date(c.externalLinkLastVerifiedAt).toLocaleDateString("en-IN")}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {c.isActive ? <CheckCircle2 className="h-4 w-4 text-[var(--sb-green)]" /> : <XCircle className="h-4 w-4 text-gray-400" />}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openPortalEditor(c)}
                            className="p-1.5 rounded-lg border border-blue-200 text-[var(--sb-blue)] hover:bg-blue-50"
                            title="Manage Official Portal Link"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                          </button>
                          {c.isActive && (
                            <button
                              onClick={() => handleDeactivate(c._id)}
                              className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50"
                              title="Deactivate"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {editingPortalCourse && (
            <form
              onSubmit={handleSavePortal}
              className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-[var(--sb-navy)]">
                    Configure Official Portal Link
                  </h3>
                  <p className="text-xs text-[var(--sb-secondary-text)]">
                    {editingPortalCourse.courseName} — Only HTTPS links from approved official domains (skillindiadigital.gov.in, kaushalverse.ncvet.gov.in, nsdcindia.org) are allowed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPortalCourse(null)}
                  className="text-xs font-bold text-gray-500 hover:text-[var(--sb-navy)]"
                >
                  Cancel
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[var(--sb-navy)] mb-1">
                    Portal Type
                  </label>
                  <select
                    value={portalType}
                    onChange={(e) => {
                      const next = e.target.value as ExternalPortalType;
                      setPortalType(next);
                      if (next !== "OTHER") {
                        setPortalName(OFFICIAL_PORTALS[next].name);
                        setPortalUrl(OFFICIAL_PORTALS[next].url);
                      }
                    }}
                    className="w-full rounded-lg border-2 border-[var(--sb-navy)]/30 px-3 py-2 text-sm"
                  >
                    <option value="SIDH">SIDH (Skill India Digital Hub)</option>
                    <option value="NQR">NQR (KaushalVerse)</option>
                    <option value="NSDC">NSDC</option>
                    <option value="OTHER">OTHER</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--sb-navy)] mb-1">
                    Portal Display Name
                  </label>
                  <input
                    type="text"
                    value={portalName}
                    onChange={(e) => setPortalName(e.target.value)}
                    placeholder="Skill India Digital Hub"
                    className="w-full rounded-lg border-2 border-[var(--sb-navy)]/30 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--sb-navy)] mb-1">
                  Official Portal URL (HTTPS)
                </label>
                <input
                  type="url"
                  value={portalUrl}
                  onChange={(e) => setPortalUrl(e.target.value)}
                  placeholder="https://www.skillindiadigital.gov.in/..."
                  className="w-full rounded-lg border-2 border-[var(--sb-navy)]/30 px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[var(--sb-navy)]">
                <input
                  type="checkbox"
                  checked={portalVerified}
                  onChange={(e) => setPortalVerified(e.target.checked)}
                />
                Mark this direct link as verified (records current verification timestamp)
              </label>

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={savingPortal}
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-xs font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)] disabled:opacity-50"
                >
                  {savingPortal ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ExternalLink className="h-3.5 w-3.5" />}
                  Save Portal Link
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === "import" && (
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 space-y-4">
          <p className="text-xs text-[var(--sb-secondary-text)]">
            Upload CSV, JSON, or Excel with <code>courseName</code> and <code>sector</code> columns.
          </p>
          <div className="flex flex-wrap gap-3">
            <input
              type="file"
              accept=".csv,.json,.xlsx,.xls"
              onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPreviewData(null); }}
              className="text-sm"
            />
            {file && (
              <>
                <button
                  onClick={() => handleImport(true)}
                  disabled={importing}
                  className="rounded-xl border-2 border-[var(--sb-navy)] px-4 py-2 text-xs font-bold"
                >
                  Preview
                </button>
                <button
                  onClick={() => handleImport(false)}
                  disabled={importing}
                  className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-green)] px-4 py-2 text-xs font-bold text-white"
                >
                  Commit Import
                </button>
              </>
            )}
          </div>
          {previewData && (
            <pre className="rounded-xl bg-gray-50 border p-3 text-xs overflow-auto max-h-64">
              {JSON.stringify(previewData, null, 2)}
            </pre>
          )}
        </div>
      )}

      {tab === "history" && (
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b-2 border-[var(--sb-navy)]">
              <tr>
                <th className="text-left px-3 py-2">Source</th>
                <th className="text-left px-3 py-2">Inserted</th>
                <th className="text-left px-3 py-2">Updated</th>
                <th className="text-left px-3 py-2">Failed</th>
                <th className="text-left px-3 py-2">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(history as Record<string, unknown>[]).map((h, i) => (
                <tr key={i}>
                  <td className="px-3 py-2 font-semibold">{String(h.sourceName ?? "")}</td>
                  <td className="px-3 py-2 text-[var(--sb-green)] font-bold">{String(h.inserted ?? 0)}</td>
                  <td className="px-3 py-2 text-[var(--sb-blue)] font-bold">{String(h.updated ?? 0)}</td>
                  <td className="px-3 py-2 text-red-600 font-bold">{String(h.failed ?? 0)}</td>
                  <td className="px-3 py-2 text-xs text-gray-500">
                    {h.createdAt ? new Date(String(h.createdAt)).toLocaleString("en-IN") : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
