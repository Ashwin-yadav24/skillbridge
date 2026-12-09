"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { Users, Search, Loader2, ArrowLeft, ShieldAlert, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { adminStudentsApi, type ApiAdminStudent } from "@/services/api-client";

export default function AdminStudentsPage() {
  const { getToken } = useAuth();
  const [students, setStudents] = useState<ApiAdminStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Authentication required");
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      const res = await adminStudentsApi.list(tok, params);
      setStudents(res.data);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load students");
    } finally {
      setLoading(false);
    }
  }, [getToken, search, statusFilter]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  async function toggleStatus(student: ApiAdminStudent) {
    const nextStatus = student.accountStatus === "active" ? "suspended" : "active";
    setUpdatingId(student._id);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Authentication required");
      await adminStudentsApi.updateStatus(tok, student._id, nextStatus);
      await loadStudents();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to update student status");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--sb-secondary-text)] hover:text-[var(--sb-navy)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Admin Dashboard
      </Link>

      <PageHeader
        title="Student Management"
        description="View registered students, permitted account status, and platform activity summaries. Private resume files and certificates are never exposed."
        badge="ADMIN"
      />

      {err && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 p-3 text-xs text-red-700">
          {err}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full rounded-xl border-2 border-[var(--sb-navy)] bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border-2 border-[var(--sb-navy)] bg-white px-3 py-2 text-sm font-semibold"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--sb-blue)]" />
        </div>
      ) : students.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students found"
          description="Try adjusting your search or filter."
        />
      ) : (
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white overflow-x-auto shadow-navy-sm">
          <table className="w-full text-sm">
            <thead className="border-b-2 border-[var(--sb-navy)] bg-[var(--sb-cream)]">
              <tr>
                <th className="text-left px-4 py-3 font-bold">Student</th>
                <th className="text-left px-4 py-3 font-bold">Email</th>
                <th className="text-left px-4 py-3 font-bold">Activity</th>
                <th className="text-left px-4 py-3 font-bold">Status</th>
                <th className="text-right px-4 py-3 font-bold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {students.map((s) => (
                <tr key={s._id}>
                  <td className="px-4 py-3 font-bold text-[var(--sb-navy)]">{s.name}</td>
                  <td className="px-4 py-3 text-xs text-[var(--sb-secondary-text)]">{s.email}</td>
                  <td className="px-4 py-3 text-xs">
                    {s.activitySummary.analysesCount} analyses • {s.activitySummary.roadmapsCount} roadmaps
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={s.accountStatus === "active" ? "success" : "error"}
                      label={s.accountStatus.toUpperCase()}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => toggleStatus(s)}
                      disabled={updatingId === s._id}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                        s.accountStatus === "active"
                          ? "border-red-300 text-red-600 hover:bg-red-50"
                          : "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                      }`}
                    >
                      {s.accountStatus === "active" ? (
                        <>
                          <ShieldAlert className="h-3.5 w-3.5" /> Suspend
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Reactivate
                        </>
                      )}
                    </button>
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
