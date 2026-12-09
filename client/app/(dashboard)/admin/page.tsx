"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import {
  Users,
  Briefcase,
  BookOpen,
  MapPin,
  BarChart3,
  Shield,
  Lock,
  Database,
  Sparkles,
  FileText,
  Compass,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { adminOverviewApi, type ApiAdminOverview } from "@/services/api-client";

const ADMIN_MODULES = [
  {
    icon: Users,
    title: "Student Management",
    description:
      "View and search registered students, inspect permitted account status and activity summaries, and suspend or reactivate accounts.",
    colorClass: "bg-[var(--sb-blue)]/10 text-[var(--sb-blue)] border-[var(--sb-blue)]/30",
    href: "/admin/students",
  },
  {
    icon: Briefcase,
    title: "Occupation Management",
    description:
      "Add, edit, and curate occupation listings, competency frameworks, NSQF level mappings, and import official datasets.",
    colorClass: "bg-[var(--sb-purple)]/10 text-[var(--sb-purple)] border-[var(--sb-purple)]/30",
    href: "/admin/occupations",
  },
  {
    icon: Sparkles,
    title: "Skills Management",
    description:
      "Add and edit canonical skills, manage synonyms and aliases, and review source provenance.",
    colorClass: "bg-amber-500/10 text-amber-700 border-amber-500/30",
    href: "/admin/skills",
  },
  {
    icon: BookOpen,
    title: "Course Management",
    description:
      "Manage training programmes, skill mappings, bulk imports, and verified official government portal URLs.",
    colorClass: "bg-[var(--sb-green)]/10 text-[var(--sb-green)] border-[var(--sb-green)]/30",
    href: "/admin/courses",
  },
  {
    icon: MapPin,
    title: "Training Centre Management",
    description:
      "Maintain training centre records, location data, source verification, and bulk imports.",
    colorClass: "bg-[var(--sb-orange)]/10 text-[var(--sb-orange)] border-[var(--sb-orange)]/30",
    href: "/admin/centres",
  },
  {
    icon: Database,
    title: "Knowledge Base Management",
    description:
      "Upload official reference documents, monitor ingestion & chunk counts, re-index, and remove outdated documents.",
    colorClass: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30",
    href: "/admin/knowledge",
  },
];

export default function AdminPage() {
  const { getToken } = useAuth();
  const [overview, setOverview] = useState<ApiAdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const tok = await getToken();
        if (!tok) throw new Error("Authentication required.");
        const res = await adminOverviewApi.getOverview(tok);
        if (!cancelled) setOverview(res.data);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load admin overview.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [getToken]);

  const counts = overview?.counts;
  const statCards = [
    { label: "Registered Students", value: counts?.totalStudents ?? 0, icon: Users, color: "text-[var(--sb-blue)]" },
    { label: "Active Occupations", value: counts?.totalOccupations ?? 0, icon: Briefcase, color: "text-[var(--sb-purple)]" },
    { label: "Canonical Skills", value: counts?.totalSkills ?? 0, icon: Sparkles, color: "text-amber-600" },
    { label: "Active Courses", value: counts?.totalCourses ?? 0, icon: BookOpen, color: "text-[var(--sb-green)]" },
    { label: "Training Centres", value: counts?.totalCentres ?? 0, icon: MapPin, color: "text-[var(--sb-orange)]" },
    { label: "Skill-Gap Analyses", value: counts?.totalAnalyses ?? 0, icon: BarChart3, color: "text-[var(--sb-blue)]" },
    { label: "Career Roadmaps", value: counts?.totalRoadmaps ?? 0, icon: Compass, color: "text-[var(--sb-purple)]" },
    { label: "Knowledge Docs", value: counts?.totalKnowledgeDocs ?? 0, icon: FileText, color: "text-emerald-600" },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-start gap-3 px-5 py-4 bg-[var(--sb-red)]/10 border-2 border-[var(--sb-red)] rounded-xl">
        <Lock className="w-5 h-5 text-[var(--sb-red)] shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-[var(--sb-red)]">
            Admin Authorization Required
          </p>
          <p className="text-xs text-[var(--sb-secondary-text)] mt-0.5">
            This area is restricted to authorized administrators. Role and account status are enforced server-side via MongoDB — client claims are never trusted.
          </p>
        </div>
      </div>

      <PageHeader
        title="Admin Dashboard"
        description="Live platform overview and management console for SkillBridge AI administrators."
        badge="ADMIN"
        actions={
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[var(--sb-orange)]" />
            <StatusBadge status="warning" label="Restricted Access" />
          </div>
        }
      />

      {error && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 p-4 flex items-center gap-2 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Real Database Aggregation Stats */}
      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--sb-blue)]" />
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="bg-white border-2 border-[var(--sb-navy)] rounded-xl shadow-navy-sm p-4 flex items-center gap-3"
              >
                <div className={`p-2.5 rounded-lg bg-[var(--sb-cream)] border border-[var(--sb-border)] ${stat.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-[var(--sb-navy)]">
                    {stat.value}
                  </p>
                  <p className="text-xs text-[var(--sb-secondary-text)]">{stat.label}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Admin Modules */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {ADMIN_MODULES.map((mod) => {
          const Icon = mod.icon;
          return (
            <div
              key={mod.title}
              className="bg-white border-2 border-[var(--sb-navy)] rounded-2xl shadow-navy-sm p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className={`p-2.5 rounded-xl border ${mod.colorClass}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <StatusBadge status="success" label="Active" />
                </div>
                <h3 className="text-base font-extrabold text-[var(--sb-navy)] mb-1.5">
                  {mod.title}
                </h3>
                <p className="text-xs text-[var(--sb-secondary-text)] leading-relaxed">
                  {mod.description}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[var(--sb-border)]">
                <Link
                  href={mod.href}
                  className="inline-flex items-center justify-center w-full py-2 px-4 text-xs font-bold rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] text-white hover:bg-[var(--sb-blue-hover)] shadow-navy-sm transition-colors"
                >
                  Open {mod.title} →
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Platform Activity & Imports */}
      {!loading && overview && (
        <div className="grid md:grid-cols-2 gap-5">
          <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-3">
            <h2 className="font-extrabold text-[var(--sb-navy)] text-sm">
              Recent Dataset Imports
            </h2>
            {overview.recentImports.length === 0 ? (
              <p className="text-xs text-[var(--sb-secondary-text)]">
                No dataset imports recorded yet.
              </p>
            ) : (
              <ul className="divide-y divide-gray-100 text-xs">
                {overview.recentImports.map((imp) => (
                  <li key={imp._id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[var(--sb-navy)]">
                        {imp.targetType} — {imp.fileName ?? imp.sourceName ?? "Import"}
                      </p>
                      <p className="text-[11px] text-[var(--sb-secondary-text)]">
                        +{imp.insertedCount} inserted, {imp.updatedCount} updated, {imp.failedCount} failed
                        {imp.dryRun ? " (Dry Run)" : ""}
                      </p>
                    </div>
                    <span className="text-[10px] text-gray-400 shrink-0">
                      {new Date(imp.createdAt).toLocaleDateString("en-IN")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-3">
            <h2 className="font-extrabold text-[var(--sb-navy)] text-sm">
              Recent Student Activity
            </h2>
            {overview.recentActivities.length === 0 ? (
              <p className="text-xs text-[var(--sb-secondary-text)]">
                No platform activity recorded yet.
              </p>
            ) : (
              <ul className="divide-y divide-gray-100 text-xs">
                {overview.recentActivities.map((act) => (
                  <li key={act._id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[var(--sb-navy)]">{act.title}</p>
                      <p className="text-[11px] text-[var(--sb-secondary-text)]">
                        {act.activityType}
                      </p>
                    </div>
                    <span className="text-[10px] text-gray-400 shrink-0">
                      {new Date(act.createdAt).toLocaleDateString("en-IN")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
