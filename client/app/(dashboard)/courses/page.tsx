"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import {
  Search,
  GraduationCap,
  Clock,
  ChevronDown,
  Loader2,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  ExternalLink,
  Info,
  BadgeCheck,
  BookmarkIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { resolveCoursePortalFallback } from "@/lib/official-portals";
import { PageHeader } from "@/components/shared/page-header";
import { DemoBanner } from "@/components/shared/demo-banner";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  coursesApi,
  analysisApi,
  careerRecommendationsApi,
  type ApiCourse,
  type ApiSector,
  type ApiSkillGapAnalysis,
  type ApiCareerRecommendation,
} from "@/services/api-client";

function VerificationBadge({ status }: { status: string }) {
  if (status === "verified") return <StatusBadge status="success" label="Verified" />;
  if (status === "demo") return <StatusBadge status="demo" label="DEMO" />;
  if (status === "imported") return <StatusBadge status="info" label="Imported" />;
  return <StatusBadge status="warning" label="Pending" />;
}

function CourseCard({ course }: { course: ApiCourse }) {
  const sectorName =
    typeof course.sector === "object" ? course.sector.name : course.sector;

  const isVerified = course.verificationStatus === "verified";
  const portal = resolveCoursePortalFallback(course);

  const pmkvyVerified = course.schemeAssociations?.some(
    (s) => s.schemeName.toLowerCase().includes("pmkvy") && s.verified
  );

  return (
    <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm hover:-translate-y-1 transition-transform flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <Badge
          variant="outline"
          className="border-[var(--sb-blue)]/30 bg-[var(--sb-blue)]/5 px-2.5 py-0.5 text-xs font-semibold text-[var(--sb-blue)]"
        >
          {sectorName}
          <BookmarkIcon data-icon="inline-end" />
        </Badge>
        <VerificationBadge status={course.verificationStatus} />
      </div>

      <div>
        <h3 className="font-extrabold text-[var(--sb-navy)] text-base">
          {course.courseName}
        </h3>
        <p className="text-xs text-[var(--sb-secondary-text)] leading-relaxed line-clamp-2 mt-1">
          {course.description ?? "No course description available."}
        </p>
      </div>

      <div className="flex flex-wrap gap-3 text-xs text-[var(--sb-secondary-text)]">
        {isVerified && course.duration !== undefined && (
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {course.duration} {course.durationUnit}
          </span>
        )}
        {course.providerInformation?.name && (
          <span className="flex items-center gap-1">
            <GraduationCap className="h-3 w-3" />
            {course.providerInformation.name}
          </span>
        )}
      </div>

      {course.skillsCovered.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {course.skillsCovered.slice(0, 3).map((s) => (
            <span
              key={s}
              className="rounded-full bg-[var(--sb-green)]/10 px-2 py-0.5 text-xs font-semibold text-[var(--sb-green)]"
            >
              {s}
            </span>
          ))}
          {course.skillsCovered.length > 3 && (
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-[var(--sb-secondary-text)]">
              +{course.skillsCovered.length - 3} more
            </span>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {isVerified && course.nsqfLevel && (
          <span className="label-tech text-[var(--sb-secondary-text)]">
            NSQF {course.nsqfLevel}
          </span>
        )}
        {course.qualificationCode && (
          <span className="label-tech text-gray-500">
            {course.qualificationCode}
          </span>
        )}
        {pmkvyVerified && (
          <Badge variant="secondary" className="bg-[var(--sb-purple)]/10 px-2 py-0.5 font-semibold text-[var(--sb-purple)]">
            <BadgeCheck data-icon="inline-start" />
            PMKVY Verified
          </Badge>
        )}
      </div>

      <p className="text-[10px] text-[var(--sb-secondary-text)] opacity-70">
        Source: {course.sourceInformation?.name ?? "Unknown"}
      </p>

      <div className="rounded-lg border border-gray-200 bg-gray-50 p-2.5 space-y-1.5">
        <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-[var(--sb-navy)]">
          <span className="truncate">{portal.portalName}</span>
          <span
            title="Enrollment and availability are checked directly on the official government portal."
            className="text-[var(--sb-secondary-text)] cursor-help shrink-0"
          >
            <Info className="h-3.5 w-3.5" />
          </span>
        </div>
        <p className="text-[10px] text-[var(--sb-secondary-text)] leading-snug">
          {course.verificationStatus === "demo"
            ? "Demo course — Visit the official portal to check current availability."
            : !portal.isDirectVerifiedLink
            ? "Search for this course on the official portal."
            : "Verified official portal destination."}
        </p>
      </div>

      <div className="mt-auto flex flex-col sm:flex-row gap-2">
        <Link
          href={`/courses/${course._id}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[var(--sb-navy)] bg-white px-3 py-2 text-xs font-bold text-[var(--sb-navy)] hover:bg-gray-50 transition-colors"
        >
          View Details <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <a
          href={portal.portalUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Enrollment and availability are checked directly on the official government portal."
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-3 py-2 text-xs font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)] transition-colors"
        >
          Visit Official Portal <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}

export default function CoursesPage() {
  const { getToken } = useAuth();

  // Catalogue state
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sector, setSector] = useState("");
  const [nsqfLevel, setNsqfLevel] = useState("");
  const [pmkvy, setPmkvy] = useState(false);
  const [page, setPage] = useState(1);

  const [courses, setCourses] = useState<ApiCourse[]>([]);
  const [sectors, setSectors] = useState<ApiSector[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 12, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Skill-gap recommendation state (Phase 8 AI + deterministic)
  const [analyses, setAnalyses] = useState<ApiSkillGapAnalysis[]>([]);
  const [selectedAnalysisId, setSelectedAnalysisId] = useState("");
  const [recommendation, setRecommendation] = useState<ApiCareerRecommendation | null>(null);
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    coursesApi.getSectors().then((r) => setSectors(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    getToken()
      .then((tok) => {
        if (!tok) return;
        return analysisApi.list(tok).then((r) => {
          const list = r.data ?? [];
          setAnalyses(list);
          if (list.length > 0) setSelectedAnalysisId(list[0]._id);
        });
      })
      .catch(() => {});
  }, [getToken]);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = { page: String(page), limit: "12" };
      if (debouncedSearch) params.search = debouncedSearch;
      if (sector) params.sector = sector;
      if (nsqfLevel) params.nsqfLevel = nsqfLevel;
      if (pmkvy) params.pmkvy = "true";

      const res = await coursesApi.list(params);
      setCourses(res.data);
      setPagination(res.pagination);
    } catch {
      setError("Failed to load courses. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, sector, nsqfLevel, pmkvy, page]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  async function handleRecommend() {
    if (!selectedAnalysisId || recLoading) return;
    setRecLoading(true);
    setRecError(null);
    try {
      const tok = await getToken();
      if (!tok) throw new Error("Please sign in to generate course recommendations.");
      const res = await careerRecommendationsApi.generate(tok, {
        analysisId: selectedAnalysisId,
        limit: 6,
      });
      setRecommendation(res.data);
    } catch (e: unknown) {
      setRecError(e instanceof Error ? e.message : "Failed to generate recommendations.");
    } finally {
      setRecLoading(false);
    }
  }

  const hasDemo = courses.some((c) => c.verificationStatus === "demo");

  return (
    <div className="max-w-7xl space-y-6">
      <PageHeader
        badge="TRAINING DISCOVERY"
        title="Training Courses & Recommendations"
        highlight="Courses"
        description="Explore training programmes or generate deterministic course recommendations from your Phase 6 skill-gap analysis."
      />

      {hasDemo && (
        <DemoBanner message="Some course listings are DEMO DATA for illustration. Verify official details with training providers or SIDH/NQR." />
      )}

      {/* Skill-Gap Course Recommender */}
      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[var(--sb-blue)]" />
              <h2 className="font-extrabold text-[var(--sb-navy)]">
                Match Courses to Your Skill Gaps
              </h2>
            </div>
            <p className="text-xs text-[var(--sb-secondary-text)] mt-0.5">
              Deterministic ranking based on missing and partially matched competencies from your saved analyses.
            </p>
          </div>

          {analyses.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedAnalysisId}
                onChange={(e) => setSelectedAnalysisId(e.target.value)}
                className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-2 text-xs font-semibold text-[var(--sb-navy)]"
              >
                {analyses.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.occupationSnapshot?.title ?? "Analysis"} ({a.overallMatchScore}% match)
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleRecommend}
                disabled={recLoading}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-xs font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)] disabled:opacity-50"
              >
                {recLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Recommend Courses
              </button>
            </div>
          ) : (
            <Link
              href="/skill-analysis"
              className="text-xs font-bold text-[var(--sb-blue)] hover:underline"
            >
              Run a Skill Analysis first →
            </Link>
          )}
        </div>

        {recError && (
          <p className="text-xs font-semibold text-[var(--sb-red)]">{recError}</p>
        )}

        {recommendation && (
          <div className="space-y-3 pt-2 border-t border-gray-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="label-tech text-xs text-[var(--sb-navy)]">
                Top Matches for {recommendation.occupationTitle} ({recommendation.recommendedCourses.length} found)
              </p>
              <span className="text-[10px] rounded-full bg-gray-100 px-2.5 py-0.5 font-semibold text-gray-600">
                {recommendation.aiExplanationStatus === "generated" ? "AI Explanation + Deterministic Score" : "Deterministic Explanation"}
              </span>
            </div>
            {recommendation.aiGuidanceSummary && (
              <p className="text-xs text-[var(--sb-navy)] bg-[var(--sb-cream)] border border-gray-200 rounded-xl p-3 leading-relaxed">
                {recommendation.aiGuidanceSummary}
              </p>
            )}
            {recommendation.recommendedCourses.length === 0 ? (
              <p className="text-xs text-[var(--sb-secondary-text)]">
                No courses in the catalogue matched your missing or partial competencies yet.
              </p>
            ) : (
              <div className="grid md:grid-cols-2 gap-3">
                {recommendation.recommendedCourses.map((rc) => (
                  <div
                    key={rc.courseId}
                    className="rounded-xl border border-[var(--sb-blue)]/40 bg-[var(--sb-blue)]/5 p-4 flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/courses/${rc.courseId}`}
                          className="font-bold text-sm text-[var(--sb-navy)] hover:underline"
                        >
                          {rc.courseName}
                        </Link>
                        <div className="flex items-center gap-2 mt-1">
                          <VerificationBadge status={rc.verificationStatus} />
                          <span className="text-[10px] text-gray-500">{rc.sourceName}</span>
                        </div>
                      </div>
                      <span className="rounded-full bg-[var(--sb-blue)] px-2.5 py-0.5 text-xs font-bold text-white shrink-0">
                        {rc.recommendationScore}% fit
                      </span>
                    </div>
                    <p className="text-xs text-[var(--sb-secondary-text)] flex items-start gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[var(--sb-green)] mt-0.5 shrink-0" />
                      {rc.reason}
                    </p>
                    {rc.skillsCovered.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {rc.skillsCovered.map((s) => (
                          <span key={s} className="rounded-full bg-[var(--sb-green)]/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--sb-green)]">
                            ✓ {s}
                          </span>
                        ))}
                      </div>
                    )}
                    {rc.centreReferences.length > 0 && (
                      <p className="text-[10px] text-gray-500">
                        Centres: {rc.centreReferences.map((cr) => `${cr.centreName} (${cr.city})`).join(", ")}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-4 shadow-navy-sm flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--sb-secondary-text)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by course or skill…"
            className="w-full rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] pl-9 pr-3 py-2 text-sm font-medium text-[var(--sb-navy)] placeholder:text-[var(--sb-secondary-text)] outline-none focus:border-[var(--sb-blue)]"
          />
        </div>

        <div className="relative">
          <select
            value={sector}
            onChange={(e) => { setSector(e.target.value); setPage(1); }}
            className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] pl-3 pr-8 py-2 text-sm font-semibold text-[var(--sb-navy)] appearance-none cursor-pointer outline-none focus:border-[var(--sb-blue)]"
          >
            <option value="">All Sectors</option>
            {sectors.map((s) => (
              <option key={s._id} value={s.slug}>{s.name}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none text-[var(--sb-secondary-text)]" />
        </div>

        <div className="relative">
          <select
            value={nsqfLevel}
            onChange={(e) => { setNsqfLevel(e.target.value); setPage(1); }}
            className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] pl-3 pr-8 py-2 text-sm font-semibold text-[var(--sb-navy)] appearance-none cursor-pointer outline-none focus:border-[var(--sb-blue)]"
          >
            <option value="">All NSQF Levels</option>
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"].map((l) => (
              <option key={l} value={l}>NSQF {l}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none text-[var(--sb-secondary-text)]" />
        </div>

        <label className="flex items-center gap-2 cursor-pointer rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-2">
          <input
            type="checkbox"
            checked={pmkvy}
            onChange={(e) => { setPmkvy(e.target.checked); setPage(1); }}
            className="accent-[var(--sb-blue)]"
          />
          <span className="text-sm font-semibold text-[var(--sb-navy)]">PMKVY Verified</span>
        </label>
      </div>

      <p className="label-tech text-[var(--sb-secondary-text)]">
        {loading ? "Loading…" : `${pagination.total} course${pagination.total !== 1 ? "s" : ""} found`}
      </p>

      {error && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 p-4 text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={fetchCourses} className="text-xs font-bold underline">Retry</button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--sb-blue)]" />
        </div>
      ) : courses.length === 0 ? (
        <EmptyState icon={GraduationCap} title="No courses found" description="Try adjusting your search or filters." />
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {courses.map((c) => (
              <CourseCard key={c._id} course={c} />
            ))}
          </div>

          {pagination.pages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-xl border-2 border-[var(--sb-navy)] px-4 py-2 text-sm font-bold disabled:opacity-40"
              >
                Previous
              </button>
              <span className="label-tech text-[var(--sb-secondary-text)]">
                Page {page} / {pagination.pages}
              </span>
              <button
                disabled={page >= pagination.pages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-xl border-2 border-[var(--sb-navy)] px-4 py-2 text-sm font-bold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
