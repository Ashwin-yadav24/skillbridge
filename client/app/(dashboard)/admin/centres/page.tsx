"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import {
  MapPin,
  Plus,
  Trash2,
  Upload,
  Search,
  Loader2,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { adminCentresApi, type ApiTrainingCentre } from "@/services/api-client";

export default function AdminCentresPage() {
  const { getToken } = useAuth();
  const [centres, setCentres] = useState<ApiTrainingCentre[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [centreName, setCentreName] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [saving, setSaving] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [importRes, setImportRes] = useState<Record<string, unknown> | null>(null);

  const loadCentres = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) return;
      const params: Record<string, string> = { limit: "30" };
      if (search) params.search = search;
      const res = await adminCentresApi.list(tok, params);
      setCentres(res.data ?? []);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to load centres.");
    } finally {
      setLoading(false);
    }
  }, [getToken, search]);

  useEffect(() => {
    loadCentres();
  }, [loadCentres]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Sign in required.");
      await adminCentresApi.create(tok, {
        centreName,
        city,
        state,
        pinCode: pinCode || undefined,
        verificationStatus: "pending",
      });
      setCentreName("");
      setCity("");
      setState("");
      setPinCode("");
      setShowAdd(false);
      loadCentres();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Create failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(id: string) {
    if (!confirm("Deactivate this training centre?")) return;
    const tok = await getToken();
    if (!tok) return;
    await adminCentresApi.deactivate(tok, id);
    loadCentres();
  }

  async function handleImport(preview: boolean) {
    if (!file) return;
    const tok = await getToken();
    if (!tok) return;
    const res = await adminCentresApi.import(tok, file, preview);
    setImportRes(res.data as Record<string, unknown>);
    if (!preview) loadCentres();
  }

  return (
    <div className="max-w-6xl space-y-6">
      <PageHeader
        badge="ADMIN"
        title="Training Centre Management"
        highlight="Centre"
        description="Manage verified and demo training centres, addresses, and bulk imports."
        actions={
          <Link href="/admin" className="text-xs font-semibold text-[var(--sb-secondary-text)] underline">
            ← Admin Home
          </Link>
        }
      />

      {err && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {err}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search centres…"
            className="w-full rounded-xl border-2 border-[var(--sb-navy)] bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-sm font-bold text-white shadow-navy-sm"
        >
          <Plus className="h-4 w-4" /> Add Centre
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 grid sm:grid-cols-2 gap-3"
        >
          <input
            required
            value={centreName}
            onChange={(e) => setCentreName(e.target.value)}
            placeholder="Centre Name *"
            className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
          />
          <input
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City *"
            className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
          />
          <input
            required
            value={state}
            onChange={(e) => setState(e.target.value)}
            placeholder="State *"
            className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
          />
          <input
            value={pinCode}
            onChange={(e) => setPinCode(e.target.value)}
            placeholder="PIN Code"
            className="rounded-xl border-2 border-[var(--sb-navy)] px-3 py-2 text-sm"
          />
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-green)] px-5 py-2 text-sm font-bold text-white"
            >
              {saving ? "Saving…" : "Save Centre"}
            </button>
          </div>
        </form>
      )}

      {/* Bulk import bar */}
      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <Upload className="h-4 w-4 text-[var(--sb-blue)]" />
          <span className="text-xs font-bold">Bulk Import Centres (CSV/JSON/Excel):</span>
          <input
            type="file"
            accept=".csv,.json,.xlsx,.xls"
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); setImportRes(null); }}
            className="text-xs"
          />
          {file && (
            <>
              <button onClick={() => handleImport(true)} className="rounded-lg border px-3 py-1 text-xs font-bold">
                Preview
              </button>
              <button onClick={() => handleImport(false)} className="rounded-lg bg-[var(--sb-green)] text-white px-3 py-1 text-xs font-bold">
                Commit
              </button>
            </>
          )}
        </div>
        {importRes && (
          <pre className="rounded-lg bg-gray-50 border p-2 text-xs overflow-auto max-h-40">
            {JSON.stringify(importRes, null, 2)}
          </pre>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--sb-blue)]" />
        </div>
      ) : centres.length === 0 ? (
        <EmptyState icon={MapPin} title="No centres found" description="Add a training centre or import a dataset." />
      ) : (
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white overflow-hidden shadow-navy-sm">
          <table className="w-full text-sm">
            <thead className="border-b-2 border-[var(--sb-navy)] bg-[var(--sb-cream)]">
              <tr>
                <th className="text-left px-4 py-3 font-bold">Centre</th>
                <th className="text-left px-4 py-3 font-bold">Location</th>
                <th className="text-left px-4 py-3 font-bold">Status</th>
                <th className="text-left px-4 py-3 font-bold">Active</th>
                <th className="text-right px-4 py-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {centres.map((c) => (
                <tr key={c._id}>
                  <td className="px-4 py-3 font-bold">{c.centreName}</td>
                  <td className="px-4 py-3">
                    {c.city}, {c.state} {c.pinCode ? `(${c.pinCode})` : ""}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={c.verificationStatus === "verified" ? "success" : c.verificationStatus === "demo" ? "demo" : "info"}
                      label={c.verificationStatus}
                    />
                  </td>
                  <td className="px-4 py-3">
                    {c.isActive ? <CheckCircle2 className="h-4 w-4 text-[var(--sb-green)]" /> : <XCircle className="h-4 w-4 text-gray-400" />}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {c.isActive && (
                      <button
                        onClick={() => handleDeactivate(c._id)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50"
                        title="Deactivate"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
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
