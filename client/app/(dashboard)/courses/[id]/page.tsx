"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useState, useEffect } from "react";
import {
  ArrowLeft,
  Clock,
  GraduationCap,
  CheckCircle2,
  MapPin,
  Info,
  ShieldCheck,
  Loader2,
  FileSearch,
  ExternalLink,
} from "lucide-react";
import { resolveCoursePortalFallback } from "@/lib/official-portals";
import { DemoBanner } from "@/components/shared/demo-banner";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  coursesApi,
  type ApiCourse,
  type ApiTrainingCentre,
} from "@/services/api-client";

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [course, setCourse] = useState<ApiCourse | null>(null);
  const [centres, setCentres] = useState<ApiTrainingCentre[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([coursesApi.getById(id), coursesApi.getCentres(id)])
      .then(([cRes, ctrRes]) => {
        setCourse(cRes.data);
        setCentres(ctrRes.data ?? []);
      })
      .catch(() => setError("Failed to load course details."))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-10 w-10 animate-spin text-[var(--sb-blue)]" />
      </div>
    );
  }

  if (error || !course) {
    return (
      <EmptyState
        icon={FileSearch}
        title="Course not found"
        description={error ?? "This course does not exist or has been deactivated."}
        action={
          <Link href="/courses" className="text-sm font-bold text-[var(--sb-blue)] hover:underline">
            ← Back to Courses
          </Link>
        }
      />
    );
  }

  const sectorName =
    typeof course.sector === "object" ? course.sector.name : course.sector;

  return (
    <div className="max-w-4xl space-y-6">
      <Link
        href="/courses"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--sb-secondary-text)] hover:text-[var(--sb-navy)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Courses
      </Link>

      {course.verificationStatus === "demo" && (
        <DemoBanner message="This course record is DEMO DATA. Verify official details with NSDC/SIDH or the training provider." />
      )}

      {/* Header */}
      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-6 shadow-navy space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="rounded-full border border-[var(--sb-blue)]/30 bg-[var(--sb-blue)]/5 px-3 py-1 text-xs font-bold text-[var(--sb-blue)]">
                {sectorName}
              </span>
              <StatusBadge
                status={
                  course.verificationStatus === "verified"
                    ? "success"
                    : course.verificationStatus === "demo"
                    ? "demo"
                    : course.verificationStatus === "imported"
                    ? "info"
                    : "warning"
                }
                label={course.verificationStatus.toUpperCase()}
              />
            </div>
            <h1 className="text-2xl font-extrabold text-[var(--sb-navy)]">
              {course.courseName}
            </h1>
          </div>

          <div className="flex flex-col items-end gap-1">
            {course.verificationStatus === "verified" && course.nsqfLevel && (
              <span className="rounded-full bg-[var(--sb-green)]/10 px-3 py-1 text-xs font-bold text-[var(--sb-green)]">
                NSQF Level {course.nsqfLevel}
              </span>
            )}
            {course.qualificationCode && (
              <span className="label-tech text-xs text-gray-500">
                QC: {course.qualificationCode}
              </span>
            )}
            {course.qpCode && (
              <span className="label-tech text-xs text-gray-500">
                QP: {course.qpCode}
              </span>
            )}
          </div>
        </div>

        {course.description && (
          <p className="text-sm text-[var(--sb-secondary-text)] leading-relaxed">
            {course.description}
          </p>
        )}

        <div className="flex flex-wrap gap-4 pt-2 border-t border-gray-100 text-xs text-[var(--sb-secondary-text)]">
          {course.verificationStatus === "verified" && course.duration !== undefined && (
            <span className="flex items-center gap-1.5 font-semibold">
              <Clock className="h-4 w-4 text-[var(--sb-blue)]" />
              Duration: {course.duration} {course.durationUnit}
            </span>
          )}
          {course.providerInformation?.name && (
            <span className="flex items-center gap-1.5 font-semibold">
              <GraduationCap className="h-4 w-4 text-[var(--sb-purple)]" />
              Provider: {course.providerInformation.name}
            </span>
          )}
        </div>

        {/* Official Portal Redirection */}
        {(() => {
          const portal = resolveCoursePortalFallback(course);
          return (
            <div className="rounded-xl border-2 border-[var(--sb-navy)]/15 bg-[var(--sb-blue)]/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="label-tech text-xs text-[var(--sb-navy)]">
                    Official Portal: {portal.portalName}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      portal.isDirectVerifiedLink
                        ? "bg-[var(--sb-green)]/10 text-[var(--sb-green)]"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {portal.isDirectVerifiedLink ? "Verified Direct Link" : "General Search Link"}
                  </span>
                </div>
                <p className="text-xs text-[var(--sb-secondary-text)]">
                  {course.verificationStatus === "demo"
                    ? "Demo course — Visit the official portal to check current availability."
                    : !portal.isDirectVerifiedLink
                    ? "Search for this course on the official portal."
                    : "Check live enrollment, batch dates, and seat availability on the official government portal."}
                </p>
                {course.externalLinkLastVerifiedAt && (
                  <p className="text-[10px] text-[var(--sb-secondary-text)]">
                    Link verified: {new Date(course.externalLinkLastVerifiedAt).toLocaleDateString()}
                  </p>
                )}
              </div>

              <a
                href={portal.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Enrollment and availability are checked on the official government portal."
                className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2.5 text-sm font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)] transition-colors"
              >
                Visit Official Portal <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          );
        })()}
      </div>

      {/* Eligibility & Certification */}
      {(course.eligibility || course.certificationInformation) && (
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-6 shadow-navy-sm space-y-3">
          <h2 className="text-lg font-extrabold text-[var(--sb-navy)]">
            Eligibility & Certification
          </h2>
          {course.eligibility && (
            <div>
              <p className="label-tech text-xs text-[var(--sb-navy)]">Eligibility</p>
              <p className="text-sm text-[var(--sb-secondary-text)] mt-0.5">{course.eligibility}</p>
            </div>
          )}
          {course.certificationInformation && (
            <div>
              <p className="label-tech text-xs text-[var(--sb-navy)]">Certification</p>
              <p className="text-sm text-[var(--sb-secondary-text)] mt-0.5">
                {course.certificationInformation}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Learning Outcomes & Skills */}
      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-6 shadow-navy-sm space-y-4">
        <h2 className="text-lg font-extrabold text-[var(--sb-navy)]">
          Learning Outcomes & Competencies Covered
        </h2>

        {course.learningOutcomes?.length > 0 && (
          <ul className="space-y-2">
            {course.learningOutcomes.map((lo, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-[var(--sb-navy)]">
                <CheckCircle2 className="h-4 w-4 text-[var(--sb-green)] mt-0.5 shrink-0" />
                <span>{lo}</span>
              </li>
            ))}
          </ul>
        )}

        {(course.mappedSkills?.length ?? 0) > 0 && (
          <div className="space-y-2 pt-2">
            <p className="label-tech text-xs text-[var(--sb-navy)]">Mapped Skills</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {course.mappedSkills!.map((ms) => (
                <div
                  key={ms._id}
                  className="rounded-lg border border-gray-200 bg-[var(--sb-card)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[var(--sb-navy)]">
                      {ms.skillId.name}
                    </span>
                    <span className="text-[10px] rounded-full bg-white border border-gray-200 px-2 py-0.5 font-semibold uppercase">
                      {ms.coverageLevel}
                    </span>
                  </div>
                  {ms.learningOutcome && (
                    <p className="text-xs text-[var(--sb-secondary-text)] mt-1">
                      {ms.learningOutcome}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Scheme Associations */}
      {course.schemeAssociations?.length > 0 && (
        <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-6 shadow-navy-sm space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[var(--sb-purple)]" />
            <h2 className="text-lg font-extrabold text-[var(--sb-navy)]">Scheme Associations</h2>
          </div>
          {course.schemeAssociations.map((s, i) => (
            <div
              key={i}
              className="flex items-center justify-between rounded-lg border border-gray-200 p-3"
            >
              <span className="font-bold text-sm text-[var(--sb-navy)]">{s.schemeName}</span>
              <StatusBadge
                status={s.verified ? "success" : "warning"}
                label={s.verified ? "Verified" : "Unverified"}
              />
            </div>
          ))}
        </div>
      )}

      {/* Related Training Centres */}
      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-6 shadow-navy-sm space-y-3">
        <h2 className="text-lg font-extrabold text-[var(--sb-navy)]">
          Training Centres Offering This Course ({centres.length})
        </h2>
        {centres.length === 0 ? (
          <p className="text-sm text-[var(--sb-secondary-text)]">
            No training centres are currently linked to this course.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {centres.map((ctr) => (
              <Link
                key={ctr._id}
                href={`/centres/${ctr._id}`}
                className="rounded-xl border border-gray-200 p-4 hover:border-[var(--sb-blue)] transition-colors block"
              >
                <p className="font-bold text-sm text-[var(--sb-navy)]">{ctr.centreName}</p>
                <p className="text-xs text-[var(--sb-secondary-text)] flex items-center gap-1 mt-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {ctr.city}, {ctr.state} {ctr.pinCode ? `(${ctr.pinCode})` : ""}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Provenance */}
      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs text-gray-600 space-y-1">
        <div className="flex items-center gap-1.5 font-bold text-gray-500 uppercase">
          <Info className="h-4 w-4" /> Source & Provenance
        </div>
        <p>
          <span className="font-semibold">Source:</span>{" "}
          {course.sourceInformation?.name ?? "Not specified"}
        </p>
        {course.lastUpdatedAt && (
          <p>
            <span className="font-semibold">Last Updated:</span>{" "}
            {new Date(course.lastUpdatedAt).toLocaleDateString("en-IN")}
          </p>
        )}
      </div>
    </div>
  );
}
