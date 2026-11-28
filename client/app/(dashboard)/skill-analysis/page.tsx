"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileText,
  Briefcase,
  Search,
  Loader2,
  Sparkles,
  History,
  Trash2,
  Info,
  CheckSquare,
  Square,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DemoBanner } from "@/components/shared/demo-banner";
import { MetricCard } from "@/components/shared/metric-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  resumesApi,
  occupationsApi,
  analysisApi,
  type ApiResume,
  type ApiOccupation,
  type ApiSkill,
  type ApiSkillGapAnalysis,
  type ApiCompetencyResult,
} from "@/services/api-client";

// ─── Helper badges ────────────────────────────────────────────────────────────

function VerificationBadge({ status }: { status: string }) {
  if (status === "verified") return <StatusBadge status="success" label="Verified" />;
  if (status === "demo") return <StatusBadge status="demo" label="DEMO" />;
  if (status === "imported") return <StatusBadge status="info" label="Imported" />;
  return <StatusBadge status="warning" label="Pending" />;
}

function CompetencyRow({ item }: { item: ApiCompetencyResult }) {
  const borderStyle =
    item.matchStatus === "MATCHED"
      ? "border-[var(--sb-green)]/40 bg-[var(--sb-green)]/5"
      : item.matchStatus === "PARTIAL"
      ? "border-[var(--sb-orange)]/40 bg-[var(--sb-orange)]/5"
      : "border-gray-200 bg-[var(--sb-card)]";

  const Icon =
    item.matchStatus === "MATCHED"
      ? CheckCircle2
      : item.matchStatus === "PARTIAL"
      ? AlertCircle
      : XCircle;

  const iconColor =
    item.matchStatus === "MATCHED"
      ? "text-[var(--sb-green)]"
      : item.matchStatus === "PARTIAL"
      ? "text-[var(--sb-orange)]"
      : "text-[var(--sb-red)]";

  return (
    <div className={`rounded-xl border p-4 space-y-2 ${borderStyle}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${iconColor}`} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-sm text-[var(--sb-navy)]">
                {item.skillName}
              </span>
              <span className="text-[10px] rounded-full bg-white border border-gray-200 px-2 py-0.5 font-semibold text-gray-600">
                {item.skillCategory}
              </span>
              {item.mandatory ? (
                <StatusBadge status="error" label="Mandatory" />
              ) : (
                <StatusBadge status="info" label="Optional" />
              )}
            </div>
            {item.requiredCompetency && (
              <p className="text-xs text-[var(--sb-secondary-text)] mt-1">
                {item.requiredCompetency}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="label-tech rounded-full bg-white border border-gray-200 px-2.5 py-0.5">
            Weight: {item.importanceWeight}
          </span>
          <span className="label-tech rounded-full bg-white border border-gray-200 px-2.5 py-0.5">
            Score: {item.matchValue}
          </span>
        </div>
      </div>

      {item.resumeEvidence && (
        <p className="text-xs bg-white/80 border border-gray-200 rounded-lg px-3 py-1.5 text-[var(--sb-navy)]">
          <span className="font-bold">Resume Evidence: </span>
          &ldquo;{item.resumeEvidence}&rdquo;
          {item.matchedResumeSkill && (
            <span className="text-[var(--sb-secondary-text)]">
              {" "}
              (from &ldquo;{item.matchedResumeSkill}&rdquo;)
            </span>
          )}
        </p>
      )}

      <p className="text-xs text-[var(--sb-secondary-text)]">
        <span className="font-semibold text-[var(--sb-navy)]">
          [{item.matchingMethod}]{" "}
        </span>
        {item.explanation}
      </p>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function SkillAnalysisPage() {
  const { getToken } = useAuth();

  // Selection state
  const [resumes, setResumes] = useState<ApiResume[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<string>("");

  const [occSearch, setOccSearch] = useState("");
  const [occupations, setOccupations] = useState<ApiOccupation[]>([]);
  const [selectedOccupationId, setSelectedOccupationId] = useState<string>("");

  // Confirmed skills state (keyed by index)
  const [confirmedSkills, setConfirmedSkills] = useState<
    Array<ApiSkill & { confirmed: boolean }>
  >([]);

  // Analysis & History state
  const [activeReport, setActiveReport] = useState<ApiSkillGapAnalysis | null>(
    null
  );
  const [history, setHistory] = useState<ApiSkillGapAnalysis[]>([]);

  // UI state
  const [initialLoading, setInitialLoading] = useState(true);
  const [occLoading, setOccLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load resumes + analysis history on mount
  const loadInitialData = useCallback(async () => {
    setInitialLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) return;

      const [resumesRes, historyRes] = await Promise.all([
        resumesApi.list(token),
        analysisApi.list(token),
      ]);

      const resumeList = resumesRes.data ?? [];
      setResumes(resumeList);
      setHistory(historyRes.data ?? []);

      const firstCompleted = resumeList.find((r) => r.status === "completed");
      if (firstCompleted) {
        setSelectedResumeId(firstCompleted._id);
      }
    } catch (e: unknown) {
      setError(
        e instanceof Error ? e.message : "Failed to load resumes or analysis history."
      );
    } finally {
      setInitialLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Search occupations from backend
  useEffect(() => {
    const timer = setTimeout(async () => {
      setOccLoading(true);
      try {
        const params: Record<string, string> = { limit: "20" };
        if (occSearch.trim()) params.search = occSearch.trim();
        const res = await occupationsApi.list(params);
        setOccupations(res.data ?? []);
        if (!selectedOccupationId && res.data?.length > 0) {
          setSelectedOccupationId(res.data[0]._id);
        }
      } catch {
        // Keep existing list on transient search error
      } finally {
        setOccLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [occSearch, selectedOccupationId]);

  // Sync confirmedSkills when selectedResumeId changes
  useEffect(() => {
    const resume = resumes.find((r) => r._id === selectedResumeId);
    if (resume?.status === "completed" && resume.extractedData?.skills) {
      setConfirmedSkills(
        resume.extractedData.skills.map((s) => ({ ...s, confirmed: true }))
      );
    } else {
      setConfirmedSkills([]);
    }
  }, [selectedResumeId, resumes]);

  const selectedResume = resumes.find((r) => r._id === selectedResumeId);
  const selectedOccupation = occupations.find(
    (o) => o._id === selectedOccupationId
  );

  function toggleSkill(idx: number) {
    setConfirmedSkills((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, confirmed: !s.confirmed } : s))
    );
  }

  function toggleAllSkills(confirmed: boolean) {
    setConfirmedSkills((prev) => prev.map((s) => ({ ...s, confirmed })));
  }

  async function handleRunAnalysis() {
    if (analyzing) return; // Prevent duplicate submissions
    if (!selectedResumeId || !selectedOccupationId) {
      setError("Please select both a completed resume and an occupation.");
      return;
    }

    setAnalyzing(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Authentication required.");

      const skillsPayload: ApiSkill[] = confirmedSkills
        .filter((s) => s.confirmed)
        .map(({ name, category, evidence }) => ({ name, category, evidence }));

      const created = await analysisApi.create(token, {
        resumeId: selectedResumeId,
        occupationId: selectedOccupationId,
        confirmedSkills: skillsPayload,
      });

      const reportRes = await analysisApi.getReport(token, created.data._id);
      setActiveReport(reportRes.data);

      const historyRes = await analysisApi.list(token);
      setHistory(historyRes.data ?? []);
    } catch (e: unknown) {
      setError(
        e instanceof Error ? e.message : "Failed to generate skill-gap analysis."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleOpenReport(id: string) {
    setReportLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Authentication required.");
      const res = await analysisApi.getReport(token, id);
      setActiveReport(res.data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load report.");
    } finally {
      setReportLoading(false);
    }
  }

  async function handleDeleteReport(id: string) {
    try {
      const token = await getToken();
      if (!token) return;
      await analysisApi.delete(token, id);
      setHistory((prev) => prev.filter((h) => h._id !== id));
      if (activeReport?._id === id) setActiveReport(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to delete analysis.");
    }
  }

  const completedResumes = resumes.filter((r) => r.status === "completed");
  const matchedList =
    activeReport?.groupedCompetencies?.matched ??
    activeReport?.competencyResults?.filter((c) => c.matchStatus === "MATCHED") ??
    [];
  const partialList =
    activeReport?.groupedCompetencies?.partial ??
    activeReport?.competencyResults?.filter((c) => c.matchStatus === "PARTIAL") ??
    [];
  const missingList =
    activeReport?.groupedCompetencies?.missing ??
    activeReport?.competencyResults?.filter((c) => c.matchStatus === "MISSING") ??
    [];

  const chartData = (activeReport?.competencyResults ?? []).map((c) => ({
    name: c.skillName.length > 14 ? c.skillName.slice(0, 14) + "…" : c.skillName,
    score: Math.round(c.matchValue * 100),
    weight: c.importanceWeight,
  }));

  if (initialLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-10 w-10 text-[var(--sb-blue)] animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl space-y-6">
      <PageHeader
        badge="SKILL GAP ANALYSIS"
        title="Skill Gap Analysis"
        highlight="Analysis"
        description="Compare your confirmed resume skills against verified occupation competencies using our deterministic weighted scoring engine."
      />

      {error && (
        <div className="rounded-xl border-2 border-[var(--sb-red)] bg-[var(--sb-red)]/10 px-4 py-3 text-sm font-semibold text-[var(--sb-red)]">
          {error}
        </div>
      )}

      {/* Step 1 & 2: Select Resume & Occupation */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* A. Select Resume */}
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-[var(--sb-blue)]" />
              <h2 className="font-extrabold text-[var(--sb-navy)]">
                1. Select Resume
              </h2>
            </div>
            <Link
              href="/resume"
              className="text-xs font-bold text-[var(--sb-blue)] hover:underline"
            >
              Upload New →
            </Link>
          </div>

          {resumes.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No resumes uploaded"
              description="Upload a PDF or DOCX resume first so we can extract your skills."
              action={
                <Link
                  href="/resume"
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-xs font-bold text-white"
                >
                  Go to My Resume <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {resumes.map((r) => {
                const isCompleted = r.status === "completed";
                const isSelected = selectedResumeId === r._id;
                return (
                  <button
                    key={r._id}
                    type="button"
                    disabled={!isCompleted}
                    onClick={() => setSelectedResumeId(r._id)}
                    className={`w-full text-left rounded-xl border-2 p-3 transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? "border-[var(--sb-blue)] bg-[var(--sb-blue)]/5"
                        : isCompleted
                        ? "border-gray-200 hover:border-[var(--sb-navy)]"
                        : "border-gray-100 bg-gray-50 opacity-60 cursor-not-allowed"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--sb-navy)] truncate">
                        {r.originalFileName}
                      </p>
                      <p className="text-xs text-[var(--sb-secondary-text)]">
                        {r.extractedData?.skills?.length ?? 0} extracted skills •{" "}
                        {new Date(r.createdAt).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    <StatusBadge
                      status={
                        r.status === "completed"
                          ? "success"
                          : r.status === "failed"
                          ? "error"
                          : "warning"
                      }
                      label={r.status}
                    />
                  </button>
                );
              })}
            </div>
          )}

          {resumes.length > 0 && completedResumes.length === 0 && (
            <p className="text-xs text-[var(--sb-orange)] font-semibold">
              No completed resumes available yet. Wait for processing or reprocess a failed upload.
            </p>
          )}
        </div>

        {/* B. Select Occupation */}
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-[var(--sb-purple)]" />
              <h2 className="font-extrabold text-[var(--sb-navy)]">
                2. Select Occupation
              </h2>
            </div>
            <Link
              href="/opportunities"
              className="text-xs font-bold text-[var(--sb-blue)] hover:underline"
            >
              Browse All →
            </Link>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--sb-secondary-text)]" />
            <input
              value={occSearch}
              onChange={(e) => setOccSearch(e.target.value)}
              placeholder="Search occupations (e.g. Data Analyst, Developer)…"
              className="w-full rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] pl-9 pr-3 py-2 text-sm font-medium text-[var(--sb-navy)] outline-none focus:border-[var(--sb-blue)]"
            />
          </div>

          {occLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--sb-blue)]" />
            </div>
          ) : occupations.length === 0 ? (
            <p className="text-sm text-[var(--sb-secondary-text)] py-4 text-center">
              No matching occupations found.
            </p>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {occupations.map((occ) => {
                const isSelected = selectedOccupationId === occ._id;
                const sectorName =
                  typeof occ.sector === "object" ? occ.sector.name : occ.sector;
                return (
                  <button
                    key={occ._id}
                    type="button"
                    onClick={() => setSelectedOccupationId(occ._id)}
                    className={`w-full text-left rounded-xl border-2 p-3 transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? "border-[var(--sb-blue)] bg-[var(--sb-blue)]/5"
                        : "border-gray-200 hover:border-[var(--sb-navy)]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--sb-navy)] truncate">
                        {occ.title}
                      </p>
                      <p className="text-xs text-[var(--sb-secondary-text)]">
                        {sectorName}
                        {occ.nsqfLevel ? ` • NSQF Level ${occ.nsqfLevel}` : ""}
                        {occ.qpCode ? ` • ${occ.qpCode}` : ""}
                        {occ.competencyCount !== undefined
                          ? ` • ${occ.competencyCount} competencies`
                          : ""}
                      </p>
                    </div>
                    <VerificationBadge status={occ.verificationStatus} />
                  </button>
                );
              })}
            </div>
          )}

          {selectedOccupation && (
            <p className="text-[11px] text-[var(--sb-secondary-text)]">
              Source: <span className="font-semibold">{selectedOccupation.sourceInformation?.name ?? "Unknown"}</span>
            </p>
          )}
        </div>
      </div>

      {/* C. Review Extracted Skills & D. Generate Analysis */}
      {selectedResume && selectedResume.status === "completed" && (
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-[var(--sb-navy)]">
                3. Review & Confirm Extracted Skills ({confirmedSkills.filter((s) => s.confirmed).length}/{confirmedSkills.length})
              </h2>
              <p className="text-xs text-[var(--sb-secondary-text)] mt-0.5 flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 text-[var(--sb-orange)] shrink-0" />
                These are resume-identified skills extracted from your document, not independently certified proficiency.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleAllSkills(true)}
                className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-semibold hover:bg-gray-50"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => toggleAllSkills(false)}
                className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-semibold hover:bg-gray-50"
              >
                Clear
              </button>
            </div>
          </div>

          {confirmedSkills.length === 0 ? (
            <p className="text-sm text-[var(--sb-secondary-text)] italic">
              No skills were extracted from this resume. Running analysis will mark all required competencies as missing.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {confirmedSkills.map((sk, idx) => (
                <button
                  key={`${sk.name}-${idx}`}
                  type="button"
                  onClick={() => toggleSkill(idx)}
                  className={`text-left rounded-xl border p-3 transition-colors flex items-start gap-2.5 ${
                    sk.confirmed
                      ? "border-[var(--sb-blue)] bg-[var(--sb-blue)]/5"
                      : "border-gray-200 bg-gray-50 opacity-60"
                  }`}
                >
                  {sk.confirmed ? (
                    <CheckSquare className="h-4 w-4 text-[var(--sb-blue)] mt-0.5 shrink-0" />
                  ) : (
                    <Square className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[var(--sb-navy)] truncate">
                      {sk.name}
                    </p>
                    <p className="text-[11px] text-[var(--sb-secondary-text)] truncate">
                      {sk.category}
                    </p>
                    {sk.evidence && (
                      <p className="text-[11px] text-gray-500 line-clamp-1 mt-0.5">
                        &ldquo;{sk.evidence}&rdquo;
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              disabled={analyzing || !selectedResumeId || !selectedOccupationId}
              onClick={handleRunAnalysis}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-6 py-3 text-sm font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)] disabled:opacity-50 transition-colors"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Running Deterministic Analysis…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Skill Gap Report
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* E. Skill Gap Report */}
      {reportLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--sb-blue)]" />
        </div>
      )}

      {activeReport && !reportLoading && (
        <div className="space-y-6">
          {activeReport.occupationSnapshot.verificationStatus === "demo" && (
            <DemoBanner message="This report compares your resume against DEMO occupation data. No official NSDC/PMKVY certification is implied." />
          )}

          {/* Report header */}
          <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="label-tech text-xs text-[var(--sb-blue)]">
                  ANALYSIS REPORT
                </span>
                <VerificationBadge
                  status={activeReport.occupationSnapshot.verificationStatus}
                />
              </div>
              <h2 className="text-xl font-extrabold text-[var(--sb-navy)]">
                {activeReport.occupationSnapshot.title}
              </h2>
              <p className="text-xs text-[var(--sb-secondary-text)] mt-0.5">
                {activeReport.occupationSnapshot.sectorName}
                {activeReport.occupationSnapshot.nsqfLevel
                  ? ` • NSQF Level ${activeReport.occupationSnapshot.nsqfLevel}`
                  : ""}
                {activeReport.occupationSnapshot.qpCode
                  ? ` • ${activeReport.occupationSnapshot.qpCode}`
                  : ""}
                {" • "}Resume: {activeReport.resumeSnapshot.originalFileName}
                {" • "}Analyzed:{" "}
                {new Date(activeReport.analyzedAt).toLocaleString("en-IN")}
              </p>
            </div>
            <span className="label-tech text-xs rounded-full border border-gray-200 bg-gray-50 px-3 py-1">
              {activeReport.scoringMethod}
            </span>
          </div>

          {/* Metric cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="col-span-2 lg:col-span-1 rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm">
              <p className="label-tech text-[var(--sb-secondary-text)] mb-2">
                Overall Match
              </p>
              <div className="flex items-center gap-4">
                <PieChart width={80} height={80}>
                  <Pie
                    data={[
                      { value: activeReport.overallMatchScore },
                      { value: Math.max(0, 100 - activeReport.overallMatchScore) },
                    ]}
                    cx={35}
                    cy={35}
                    innerRadius={26}
                    outerRadius={38}
                    startAngle={90}
                    endAngle={-270}
                    dataKey="value"
                    strokeWidth={0}
                  >
                    <Cell fill="#0878F9" />
                    <Cell fill="#E2E8F0" />
                  </Pie>
                </PieChart>
                <span className="text-3xl font-extrabold text-[var(--sb-blue)]">
                  {activeReport.overallMatchScore}%
                </span>
              </div>
            </div>
            <MetricCard
              label="Matched"
              value={String(activeReport.matchedCount)}
              color="text-[var(--sb-green)]"
            />
            <MetricCard
              label="Partial Match"
              value={String(activeReport.partialCount)}
              color="text-[var(--sb-orange)]"
            />
            <MetricCard
              label="Missing"
              value={String(activeReport.missingCount)}
              color="text-[var(--sb-red)]"
            />
          </div>

          {/* Scoring explanation */}
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 flex items-start gap-3">
            <Info className="h-4 w-4 text-[var(--sb-blue)] mt-0.5 shrink-0" />
            <div className="text-xs text-[var(--sb-secondary-text)]">
              <p className="font-bold text-[var(--sb-navy)] mb-0.5">
                How this score was calculated
              </p>
              <p>{activeReport.scoringExplanation}</p>
            </div>
          </div>

          {/* Chart (only when there are competencies) */}
          {chartData.length > 0 && (
            <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm">
              <p className="label-tech text-[var(--sb-navy)] mb-4">
                Competency Match Breakdown (%)
              </p>
              <ResponsiveContainer width="100%" height={Math.max(200, chartData.length * 36)}>
                <BarChart data={chartData} layout="vertical" barSize={16}>
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#1E293B" }}
                    axisLine={false}
                    tickLine={false}
                    width={120}
                  />
                  <Tooltip
                    contentStyle={{
                      border: "2px solid #1E293B",
                      borderRadius: 8,
                      fontSize: 11,
                    }}
                    formatter={(v) => [`${v}%`, "Match Value"]}
                  />
                  <Bar dataKey="score" fill="#0878F9" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Competency breakdown sections */}
          <div className="space-y-4">
            {matchedList.length > 0 && (
              <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-3">
                <p className="label-tech text-[var(--sb-green)]">
                  Matched Competencies ({matchedList.length})
                </p>
                <div className="space-y-2.5">
                  {matchedList.map((item) => (
                    <CompetencyRow key={item.skillId} item={item} />
                  ))}
                </div>
              </div>
            )}

            {partialList.length > 0 && (
              <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-3">
                <p className="label-tech text-[var(--sb-orange)]">
                  Partially Matched Competencies ({partialList.length})
                </p>
                <div className="space-y-2.5">
                  {partialList.map((item) => (
                    <CompetencyRow key={item.skillId} item={item} />
                  ))}
                </div>
              </div>
            )}

            {missingList.length > 0 && (
              <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-3">
                <p className="label-tech text-[var(--sb-red)]">
                  Missing Competencies ({missingList.length})
                </p>
                <div className="space-y-2.5">
                  {missingList.map((item) => (
                    <CompetencyRow key={item.skillId} item={item} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* F. Analysis History */}
      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-4">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-[var(--sb-blue)]" />
          <h2 className="font-extrabold text-[var(--sb-navy)]">
            Analysis History ({history.length})
          </h2>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-[var(--sb-secondary-text)]">
            No previous analyses yet. Select a resume and occupation above to generate your first report.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b-2 border-[var(--sb-navy)] bg-[var(--sb-cream)]">
                <tr>
                  <th className="text-left px-3 py-2.5 font-bold text-[var(--sb-navy)]">
                    Occupation
                  </th>
                  <th className="text-left px-3 py-2.5 font-bold text-[var(--sb-navy)]">
                    Resume
                  </th>
                  <th className="text-left px-3 py-2.5 font-bold text-[var(--sb-navy)]">
                    Score
                  </th>
                  <th className="text-left px-3 py-2.5 font-bold text-[var(--sb-navy)]">
                    Matched / Missing
                  </th>
                  <th className="text-left px-3 py-2.5 font-bold text-[var(--sb-navy)]">
                    Date
                  </th>
                  <th className="text-right px-3 py-2.5 font-bold text-[var(--sb-navy)]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {history.map((h) => (
                  <tr key={h._id} className="hover:bg-gray-50">
                    <td className="px-3 py-2.5 font-bold text-[var(--sb-navy)]">
                      {h.occupationSnapshot?.title ?? "Unknown"}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--sb-secondary-text)]">
                      {h.resumeSnapshot?.originalFileName ?? "—"}
                    </td>
                    <td className="px-3 py-2.5 font-extrabold text-[var(--sb-blue)]">
                      {h.overallMatchScore}%
                    </td>
                    <td className="px-3 py-2.5 text-xs">
                      <span className="text-[var(--sb-green)] font-bold">
                        {h.matchedCount} matched
                      </span>
                      {" / "}
                      <span className="text-[var(--sb-red)] font-bold">
                        {h.missingCount} missing
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-gray-500">
                      {new Date(h.analyzedAt).toLocaleDateString("en-IN")}
                    </td>
                    <td className="px-3 py-2.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleOpenReport(h._id)}
                        className="rounded-lg border border-[var(--sb-navy)] bg-[var(--sb-card)] px-2.5 py-1 text-xs font-bold text-[var(--sb-navy)] hover:bg-gray-100"
                      >
                        Open Report
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReport(h._id)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 align-middle"
                        title="Delete analysis"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
