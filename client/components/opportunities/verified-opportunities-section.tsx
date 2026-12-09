"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Search,
  ExternalLink,
  BadgeCheck,
  BookmarkIcon,
  Clock,
  ShieldCheck,
  Loader2,
  Compass,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  officialOpportunitiesApi,
  type ApiOfficialOpportunity,
} from "@/services/api-client";

function getEnrolmentDisplay(status: ApiOfficialOpportunity["enrolmentStatus"]): {
  badgeStatus: "success" | "warning" | "error" | "info";
  label: string;
} {
  switch (status) {
    case "open":
      return { badgeStatus: "success", label: "Open" };
    case "upcoming":
      return { badgeStatus: "info", label: "Upcoming" };
    case "closed":
      return { badgeStatus: "error", label: "Closed" };
    default:
      return {
        badgeStatus: "warning",
        label: "Check availability on official portal",
      };
  }
}

function getActionLabel(opp: ApiOfficialOpportunity): string {
  if (opp.sourceType === "direct_opportunity") {
    return "View Official Opportunity";
  }
  if (opp.enrolmentStatus === "unknown") {
    return "Check Availability";
  }
  return "Visit Official Portal";
}

export function VerifiedOpportunitiesSection() {
  const [opportunities, setOpportunities] = useState<ApiOfficialOpportunity[]>([]);
  const [sectors, setSectors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sector, setSector] = useState("");
  const [occupation, setOccupation] = useState("");
  const [nsqfLevel, setNsqfLevel] = useState("");
  const [pmkvyOnly, setPmkvyOnly] = useState(false);
  const [enrolmentStatus, setEnrolmentStatus] = useState("");
  const [sortBy, setSortBy] = useState<"lastVerifiedAt" | "title">("lastVerifiedAt");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadOpportunities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = { limit: "24", sortBy };
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (sector) params.sector = sector;
      if (occupation.trim()) params.occupation = occupation.trim();
      if (nsqfLevel) params.nsqfLevel = nsqfLevel;
      if (pmkvyOnly) params.pmkvyAssociated = "true";
      if (enrolmentStatus) params.enrolmentStatus = enrolmentStatus;

      const res = await officialOpportunitiesApi.list(params);
      setOpportunities(res.data);
      if (res.sectors?.length) setSectors(res.sectors);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Failed to load verified official opportunities."
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, sector, occupation, nsqfLevel, pmkvyOnly, enrolmentStatus, sortBy]);

  useEffect(() => {
    void loadOpportunities();
  }, [loadOpportunities]);

  return (
    <div className="space-y-5">
      {/* Search & Filters */}
      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-4 shadow-navy-sm grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--sb-secondary-text)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by course, programme, or skill…"
            className="w-full rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] pl-9 pr-3 py-2 text-sm text-[var(--sb-navy)] placeholder:text-[var(--sb-secondary-text)] outline-none focus:border-[var(--sb-blue)]"
          />
        </div>

        <select
          value={sector}
          onChange={(e) => setSector(e.target.value)}
          className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-2 text-xs font-semibold text-[var(--sb-navy)]"
        >
          <option value="">All Sectors</option>
          {sectors.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <input
          value={occupation}
          onChange={(e) => setOccupation(e.target.value)}
          placeholder="Filter by occupation…"
          className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-2 text-xs font-semibold text-[var(--sb-navy)] placeholder:text-[var(--sb-secondary-text)]"
        />

        <select
          value={nsqfLevel}
          onChange={(e) => setNsqfLevel(e.target.value)}
          className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-2 text-xs font-semibold text-[var(--sb-navy)]"
        >
          <option value="">All NSQF Levels</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((lvl) => (
            <option key={lvl} value={String(lvl)}>
              NSQF Level {lvl}
            </option>
          ))}
        </select>

        <select
          value={enrolmentStatus}
          onChange={(e) => setEnrolmentStatus(e.target.value)}
          className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-2 text-xs font-semibold text-[var(--sb-navy)]"
        >
          <option value="">All Enrolment Statuses</option>
          <option value="open">Open</option>
          <option value="upcoming">Upcoming</option>
          <option value="closed">Closed</option>
          <option value="unknown">Check Availability</option>
        </select>

        <div className="sm:col-span-2 lg:col-span-6 flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-1.5 text-xs font-bold text-[var(--sb-navy)]">
            <input
              type="checkbox"
              checked={pmkvyOnly}
              onChange={(e) => setPmkvyOnly(e.target.checked)}
              className="accent-[var(--sb-blue)]"
            />
            PMKVY-Associated Only
          </label>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--sb-secondary-text)]">
              Sort by:
            </span>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "lastVerifiedAt" | "title")
              }
              className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-1.5 text-xs font-semibold text-[var(--sb-navy)]"
            >
              <option value="lastVerifiedAt">Recently Verified</option>
              <option value="title">Alphabetical (A–Z)</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border-2 border-[var(--sb-red)] bg-[var(--sb-red)]/10 p-4 flex items-center justify-between text-xs text-[var(--sb-red)] font-semibold">
          <span>{error}</span>
          <button onClick={() => void loadOpportunities()} className="underline font-bold">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--sb-blue)]" />
        </div>
      ) : opportunities.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No matching official opportunities"
          description="Try clearing your search or filters to view verified official skilling programmes."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {opportunities.map((opp) => {
            const enrolment = getEnrolmentDisplay(opp.enrolmentStatus);
            const occLabel =
              typeof opp.occupationId === "object" && opp.occupationId?.title
                ? opp.occupationId.title
                : opp.occupationTitle;

            return (
              <div
                key={opp._id}
                className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-5 shadow-navy-sm flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <Badge
                    variant="outline"
                    className="border-[var(--sb-blue)]/30 bg-[var(--sb-blue)]/5 px-2.5 py-0.5 text-xs font-semibold text-[var(--sb-blue)]"
                  >
                    {opp.sector}
                    <BookmarkIcon data-icon="inline-end" />
                  </Badge>
                  <StatusBadge status={enrolment.badgeStatus} label={enrolment.label} />
                </div>

                <div>
                  <h3 className="font-extrabold text-[var(--sb-navy)] text-base">
                    {opp.title}
                  </h3>
                  {occLabel && (
                    <p className="text-xs font-semibold text-[var(--sb-blue)] mt-0.5">
                      Occupation: {occLabel}
                    </p>
                  )}
                  {opp.description && (
                    <p className="text-xs text-[var(--sb-secondary-text)] leading-relaxed mt-1.5 line-clamp-3">
                      {opp.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 text-xs">
                  {opp.nsqfLevel && (
                    <Badge
                      variant="secondary"
                      className="bg-[var(--sb-green)]/10 px-2 py-0.5 font-semibold text-[var(--sb-green)]"
                    >
                      NSQF Level {opp.nsqfLevel}
                    </Badge>
                  )}
                  {opp.duration && opp.verificationStatus === "verified" && (
                    <Badge variant="outline" className="px-2 py-0.5 text-xs">
                      <Clock className="h-3 w-3 mr-1" />
                      {opp.duration}
                    </Badge>
                  )}
                  {opp.pmkvyAssociated && (
                    <Badge
                      variant="secondary"
                      className="bg-[var(--sb-purple)]/10 px-2 py-0.5 font-semibold text-[var(--sb-purple)]"
                    >
                      <BadgeCheck data-icon="inline-start" />
                      PMKVY
                    </Badge>
                  )}
                  {opp.sourceType === "portal_discovery" && (
                    <Badge variant="outline" className="text-[10px]">
                      General Official Portal Link
                    </Badge>
                  )}
                </div>

                {opp.requiredSkills?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {opp.requiredSkills.slice(0, 3).map((sk) => (
                      <span
                        key={sk}
                        className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-[var(--sb-secondary-text)]"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-gray-100 text-[11px] text-[var(--sb-secondary-text)] space-y-0.5">
                  <div className="flex items-center gap-1 font-semibold">
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--sb-green)] shrink-0" />
                    Source: {opp.officialSource}
                  </div>
                  <p>
                    Last Verified:{" "}
                    {new Date(opp.lastVerifiedAt).toLocaleDateString("en-IN")}
                  </p>
                </div>

                <a
                  href={opp.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2.5 text-xs font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)] transition-colors"
                >
                  {getActionLabel(opp)}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
