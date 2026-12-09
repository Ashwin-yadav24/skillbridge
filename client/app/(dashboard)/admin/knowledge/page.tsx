"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { Database, Upload, RefreshCw, Trash2, Loader2, ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { adminKnowledgeApi, type ApiKnowledgeDocument } from "@/services/api-client";

export default function AdminKnowledgePage() {
  const { getToken } = useAuth();
  const [docs, setDocs] = useState<ApiKnowledgeDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("official_guideline");
  const [sourceUrl, setSourceUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Authentication required");
      const res = await adminKnowledgeApi.list(tok);
      setDocs(res.data);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load knowledge documents");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Authentication required");
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", title.trim() || file.name);
      fd.append("category", category);
      if (sourceUrl.trim()) fd.append("sourceUrl", sourceUrl.trim());
      await adminKnowledgeApi.ingest(tok, fd);
      setTitle("");
      setSourceUrl("");
      setFile(null);
      await loadDocs();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to ingest document");
    } finally {
      setUploading(false);
    }
  }

  async function handleReindex(id: string) {
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Authentication required");
      await adminKnowledgeApi.reindex(tok, id);
      await loadDocs();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Re-index failed");
    }
  }

  async function handleDelete(id: string) {
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Authentication required");
      await adminKnowledgeApi.delete(tok, id);
      await loadDocs();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Delete failed");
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
        title="Knowledge Base Management"
        description="Upload reference documents for RAG retrieval, monitor chunk counts and ingestion errors, and re-index or remove outdated sources."
        badge="ADMIN"
      />

      {err && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 p-3 text-xs text-red-700">
          {err}
        </div>
      )}

      <form
        onSubmit={handleUpload}
        className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-3"
      >
        <h3 className="font-extrabold text-[var(--sb-navy)] text-sm">
          Ingest Knowledge Document (PDF, DOCX, CSV, TXT)
        </h3>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Document title"
            className="rounded-lg border-2 border-[var(--sb-navy)]/30 px-3 py-2 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border-2 border-[var(--sb-navy)]/30 px-3 py-2 text-sm"
          >
            <option value="official_guideline">Official Guideline</option>
            <option value="pmkvy_scheme">PMKVY Scheme</option>
            <option value="nsqf_framework">NSQF Framework</option>
            <option value="career_guidance">Career Guidance</option>
          </select>
          <input
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="Source URL (optional)"
            className="rounded-lg border-2 border-[var(--sb-navy)]/30 px-3 py-2 text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept=".pdf,.docx,.csv,.txt"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-xs"
          />
          <button
            type="submit"
            disabled={!file || uploading}
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            Ingest Document
          </button>
        </div>
      </form>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--sb-blue)]" />
        </div>
      ) : docs.length === 0 ? (
        <EmptyState
          icon={Database}
          title="No knowledge documents"
          description="Ingest an official PDF, DOCX, CSV, or TXT file above."
        />
      ) : (
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white overflow-x-auto shadow-navy-sm">
          <table className="w-full text-sm">
            <thead className="border-b-2 border-[var(--sb-navy)] bg-[var(--sb-cream)]">
              <tr>
                <th className="text-left px-4 py-3 font-bold">Title</th>
                <th className="text-left px-4 py-3 font-bold">Category</th>
                <th className="text-left px-4 py-3 font-bold">Chunks</th>
                <th className="text-left px-4 py-3 font-bold">Ingestion Status</th>
                <th className="text-right px-4 py-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {docs.map((d) => (
                <tr key={d._id}>
                  <td className="px-4 py-3 font-bold text-[var(--sb-navy)]">
                    <div>{d.title}</div>
                    {d.errorMessage && (
                      <div className="text-[11px] font-normal text-red-600">{d.errorMessage}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">{d.category}</td>
                  <td className="px-4 py-3 font-mono text-xs">{d.chunkCount}</td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={
                        d.ingestionStatus === "indexed"
                          ? "success"
                          : d.ingestionStatus === "failed"
                          ? "error"
                          : "warning"
                      }
                      label={d.ingestionStatus}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        onClick={() => handleReindex(d._id)}
                        className="p-1.5 rounded-lg border border-blue-200 text-[var(--sb-blue)] hover:bg-blue-50"
                        title="Re-index document"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(d._id)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50"
                        title="Delete document"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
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
