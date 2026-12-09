"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { Sparkles, Search, Plus, Trash2, Loader2, ArrowLeft, Edit3 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { adminSkillsApi, type ApiAdminSkill } from "@/services/api-client";

export default function AdminSkillsPage() {
  const { getToken } = useAuth();
  const [skills, setSkills] = useState<ApiAdminSkill[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [editingSkill, setEditingSkill] = useState<ApiAdminSkill | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Technical");
  const [synonymsText, setSynonymsText] = useState("");
  const [saving, setSaving] = useState(false);

  const loadSkills = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Authentication required");
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      const res = await adminSkillsApi.list(tok, params);
      setSkills(res.data);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load skills");
    } finally {
      setLoading(false);
    }
  }, [getToken, search]);

  useEffect(() => {
    loadSkills();
  }, [loadSkills]);

  function openAdd() {
    setEditingSkill(null);
    setName("");
    setCategory("Technical");
    setSynonymsText("");
    setShowAdd(true);
  }

  function openEdit(skill: ApiAdminSkill) {
    setShowAdd(true);
    setEditingSkill(skill);
    setName(skill.name);
    setCategory(skill.category);
    setSynonymsText((skill.synonyms ?? []).join(", "));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Authentication required");
      const synonyms = synonymsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      if (editingSkill) {
        await adminSkillsApi.update(tok, editingSkill._id, {
          name: name.trim(),
          category: category.trim(),
          synonyms,
        });
      } else {
        await adminSkillsApi.create(tok, {
          name: name.trim(),
          category: category.trim(),
          synonyms,
        });
      }
      setShowAdd(false);
      await loadSkills();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save skill");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setErr(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Authentication required");
      await adminSkillsApi.delete(tok, id);
      await loadSkills();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to delete skill");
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
        title="Skills & Synonyms Management"
        description="Curate canonical skills, aliases/synonyms, and source provenance."
        badge="ADMIN"
        actions={
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-xs font-bold text-white shadow-navy-sm"
          >
            <Plus className="h-4 w-4" /> Add Skill
          </button>
        }
      />

      {err && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 p-3 text-xs text-red-700">
          {err}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-3"
        >
          <h3 className="font-extrabold text-[var(--sb-navy)]">
            {editingSkill ? "Edit Skill" : "Add Canonical Skill"}
          </h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Skill name (e.g. Microsoft Excel)"
              className="rounded-lg border-2 border-[var(--sb-navy)]/30 px-3 py-2 text-sm"
            />
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category (e.g. Technical, Soft Skills)"
              className="rounded-lg border-2 border-[var(--sb-navy)]/30 px-3 py-2 text-sm"
            />
          </div>
          <input
            value={synonymsText}
            onChange={(e) => setSynonymsText(e.target.value)}
            placeholder="Synonyms / aliases (comma-separated, e.g. MS Excel, Excel)"
            className="w-full rounded-lg border-2 border-[var(--sb-navy)]/30 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-xs font-bold text-white"
            >
              {saving ? "Saving..." : "Save Skill"}
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-bold text-gray-600"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search skills, categories, or synonyms..."
          className="w-full rounded-xl border-2 border-[var(--sb-navy)] bg-white pl-9 pr-3 py-2 text-sm"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--sb-blue)]" />
        </div>
      ) : skills.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No skills found"
          description="Add a canonical skill or refine your search."
        />
      ) : (
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white overflow-x-auto shadow-navy-sm">
          <table className="w-full text-sm">
            <thead className="border-b-2 border-[var(--sb-navy)] bg-[var(--sb-cream)]">
              <tr>
                <th className="text-left px-4 py-3 font-bold">Skill</th>
                <th className="text-left px-4 py-3 font-bold">Category</th>
                <th className="text-left px-4 py-3 font-bold">Synonyms / Aliases</th>
                <th className="text-left px-4 py-3 font-bold">Status</th>
                <th className="text-right px-4 py-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {skills.map((sk) => (
                <tr key={sk._id}>
                  <td className="px-4 py-3 font-bold text-[var(--sb-navy)]">{sk.name}</td>
                  <td className="px-4 py-3 text-xs">{sk.category}</td>
                  <td className="px-4 py-3 text-xs text-[var(--sb-secondary-text)]">
                    {sk.synonyms?.length ? sk.synonyms.join(", ") : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={sk.verificationStatus === "verified" ? "success" : "info"}
                      label={sk.verificationStatus}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        onClick={() => openEdit(sk)}
                        className="p-1.5 rounded-lg border border-blue-200 text-[var(--sb-blue)] hover:bg-blue-50"
                        title="Edit skill"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(sk._id)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50"
                        title="Delete skill"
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
