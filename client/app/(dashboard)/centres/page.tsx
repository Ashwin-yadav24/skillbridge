"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  MapPin,
  Phone,
  Mail,
  Loader2,
  ExternalLink,
  ArrowRight,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DemoBanner } from "@/components/shared/demo-banner";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { OFFICIAL_PORTALS } from "@/lib/official-portals";
import {
  centresApi,
  coursesApi,
  type ApiTrainingCentre,
  type ApiCourse,
} from "@/services/api-client";

function getDirectionsUrl(c: ApiTrainingCentre): string | null {
  if (typeof c.latitude === "number" && typeof c.longitude === "number") {
    return `https://www.google.com/maps/search/?api=1&query=${c.latitude},${c.longitude}`;
  }
  if (c.address) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${c.address}, ${c.city}, ${c.state}`
    )}`;
  }
  return null;
}

function CentreCard({ centre }: { centre: ApiTrainingCentre }) {
  const directionsUrl = getDirectionsUrl(centre);

  return (
    <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm hover:-translate-y-1 transition-transform flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <Badge
          variant="outline"
          className="border-[var(--sb-green)]/30 bg-[var(--sb-green)]/5 px-2.5 py-0.5 text-xs font-semibold text-[var(--sb-green)]"
        >
          {centre.state}
        </Badge>
        <StatusBadge
          status={
            centre.verificationStatus === "verified"
              ? "success"
              : centre.verificationStatus === "demo"
              ? "demo"
              : centre.verificationStatus === "imported"
              ? "info"
              : "warning"
          }
          label={centre.verificationStatus.toUpperCase()}
        />
      </div>

      <div>
        <h3 className="font-extrabold text-[var(--sb-navy)]">{centre.centreName}</h3>
        <p className="flex items-center gap-1.5 text-xs text-[var(--sb-secondary-text)] mt-1">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          {centre.city}
          {centre.district ? `, ${centre.district}` : ""}, {centre.state}
          {centre.pinCode ? ` - ${centre.pinCode}` : ""}
        </p>
        {centre.address && centre.verificationStatus === "verified" ? (
          <p className="text-xs text-gray-500 mt-1">{centre.address}</p>
        ) : centre.verificationStatus !== "verified" ? (
          <p className="text-xs text-amber-700 mt-1 italic">
            Verified street address unavailable in SkillBridge AI.
          </p>
        ) : null}
      </div>

      {centre.availableCourses?.length > 0 && (
        <div>
          <p className="label-tech text-xs text-[var(--sb-navy)] mb-1">
            Courses ({centre.availableCourses.length})
          </p>
          <ul className="space-y-1">
            {centre.availableCourses.slice(0, 3).map((c, idx) => (
              <li
                key={typeof c === "string" ? c : c._id ?? idx}
                className="text-xs text-[var(--sb-secondary-text)] flex items-center gap-1.5"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--sb-blue)] shrink-0" />
                {typeof c === "string" ? c : c.courseName}
              </li>
            ))}
          </ul>
        </div>
      )}

      {centre.contactInformation?.verified ? (
        <div className="pt-2 border-t border-gray-100 space-y-1 text-xs text-[var(--sb-secondary-text)]">
          {centre.contactInformation.phone && (
            <div className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5" />
              {centre.contactInformation.phone}
            </div>
          )}
          {centre.contactInformation.email && (
            <div className="flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" />
              {centre.contactInformation.email}
            </div>
          )}
        </div>
      ) : (
        <p className="text-[11px] text-gray-500 italic pt-2 border-t border-gray-100">
          Verified contact details unavailable in SkillBridge AI.
        </p>
      )}

      <p className="text-[10px] text-[var(--sb-secondary-text)] opacity-80">
        Availability: {centre.availabilityStatus === "verified_open" ? "Verified Open" : "Unavailable in SkillBridge AI — check official portal"}
      </p>

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
        <Link
          href={`/centres/${centre._id}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[var(--sb-navy)] bg-white px-3 py-2 text-xs font-bold text-[var(--sb-navy)] hover:bg-gray-50"
        >
          Details <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <a
          href={OFFICIAL_PORTALS.SIDH.url}
          target="_blank"
          rel="noopener noreferrer"
          title="Check verified centre details and batch availability on Skill India Digital Hub."
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-3 py-2 text-xs font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)]"
        >
          Official Portal <ExternalLink className="h-3 w-3" />
        </a>
        {directionsUrl && (
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-2 text-xs font-bold text-[var(--sb-navy)] hover:bg-gray-100"
          >
            Directions <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  );
}

export default function CentresPage() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [courseId, setCourseId] = useState("");
  const [page, setPage] = useState(1);

  const [centres, setCentres] = useState<ApiTrainingCentre[]>([]);
  const [courses, setCourses] = useState<ApiCourse[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 12, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    coursesApi.list({ limit: "50" }).then((r) => setCourses(r.data ?? [])).catch(() => {});
  }, []);

  const fetchCentres = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = { page: String(page), limit: "12" };
      if (debouncedSearch) params.search = debouncedSearch;
      if (stateFilter.trim()) params.state = stateFilter.trim();
      if (cityFilter.trim()) params.city = cityFilter.trim();
      if (pinCode.trim()) params.pinCode = pinCode.trim();
      if (courseId) params.courseId = courseId;

      const res = await centresApi.list(params);
      setCentres(res.data);
      setPagination(res.pagination);
    } catch {
      setError("Failed to load training centres.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, stateFilter, cityFilter, pinCode, courseId, page]);

  useEffect(() => {
    fetchCentres();
  }, [fetchCentres]);

  const hasDemo = centres.some((c) => c.verificationStatus === "demo");

  return (
    <div className="max-w-7xl space-y-6">
      <PageHeader
        badge="TRAINING CENTRES"
        title="Training Centre Discovery"
        highlight="Discovery"
        description="Find training centres by city, state, district, PIN code, or course."
      />

      {hasDemo && (
        <DemoBanner message="Some centre records are DEMO DATA. Contact centres directly or check SIDH before visiting; live seat availability is not implied." />
      )}

      {/* Filters */}
      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-4 shadow-navy-sm grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--sb-secondary-text)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search centre name, city, district…"
            className="w-full rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] pl-9 pr-3 py-2 text-sm font-medium text-[var(--sb-navy)] outline-none focus:border-[var(--sb-blue)]"
          />
        </div>
        <input
          value={stateFilter}
          onChange={(e) => { setStateFilter(e.target.value); setPage(1); }}
          placeholder="State (e.g. Delhi)"
          className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-2 text-sm font-medium text-[var(--sb-navy)] outline-none focus:border-[var(--sb-blue)]"
        />
        <input
          value={cityFilter}
          onChange={(e) => { setCityFilter(e.target.value); setPage(1); }}
          placeholder="City (e.g. Bengaluru)"
          className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-2 text-sm font-medium text-[var(--sb-navy)] outline-none focus:border-[var(--sb-blue)]"
        />
        <input
          value={pinCode}
          onChange={(e) => { setPinCode(e.target.value); setPage(1); }}
          placeholder="PIN Code (e.g. 110020)"
          className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-2 text-sm font-medium text-[var(--sb-navy)] outline-none focus:border-[var(--sb-blue)]"
        />
        <select
          value={courseId}
          onChange={(e) => { setCourseId(e.target.value); setPage(1); }}
          className="lg:col-span-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-2 text-sm font-semibold text-[var(--sb-navy)] outline-none focus:border-[var(--sb-blue)]"
        >
          <option value="">All Courses</option>
          {courses.map((c) => (
            <option key={c._id} value={c._id}>{c.courseName}</option>
          ))}
        </select>
      </div>

      <p className="label-tech text-[var(--sb-secondary-text)]">
        {loading ? "Loading…" : `${pagination.total} centre${pagination.total !== 1 ? "s" : ""} found`}
      </p>

      {error && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 p-4 text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={fetchCentres} className="text-xs font-bold underline">Retry</button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--sb-blue)]" />
        </div>
      ) : centres.length === 0 ? (
        <EmptyState icon={MapPin} title="No centres found" description="Try adjusting your location or course filters." />
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {centres.map((c) => (
              <CentreCard key={c._id} centre={c} />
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
