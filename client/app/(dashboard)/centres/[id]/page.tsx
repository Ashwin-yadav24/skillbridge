"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useState, useEffect } from "react";
import {
  ArrowLeft,
  MapPin,
  Phone,
  Mail,
  ExternalLink,
  GraduationCap,
  Info,
  Loader2,
  FileSearch,
} from "lucide-react";
import { DemoBanner } from "@/components/shared/demo-banner";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { OFFICIAL_PORTALS } from "@/lib/official-portals";
import {
  centresApi,
  type ApiTrainingCentre,
  type ApiCourse,
} from "@/services/api-client";

export default function CentreDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [centre, setCentre] = useState<ApiTrainingCentre | null>(null);
  const [courses, setCourses] = useState<ApiCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([centresApi.getById(id), centresApi.getCourses(id)])
      .then(([ctrRes, cRes]) => {
        setCentre(ctrRes.data);
        setCourses(cRes.data ?? []);
      })
      .catch(() => setError("Failed to load training centre details."))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-10 w-10 animate-spin text-[var(--sb-blue)]" />
      </div>
    );
  }

  if (error || !centre) {
    return (
      <EmptyState
        icon={FileSearch}
        title="Training centre not found"
        description={error ?? "This centre does not exist or has been deactivated."}
        action={
          <Link href="/centres" className="text-sm font-bold text-[var(--sb-blue)] hover:underline">
            ← Back to Centres
          </Link>
        }
      />
    );
  }

  const hasCoords =
    typeof centre.latitude === "number" && typeof centre.longitude === "number";
  const directionsUrl = hasCoords
    ? `https://www.google.com/maps/search/?api=1&query=${centre.latitude},${centre.longitude}`
    : centre.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${centre.address}, ${centre.city}, ${centre.state}`
      )}`
    : null;

  return (
    <div className="max-w-4xl space-y-6">
      <Link
        href="/centres"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--sb-secondary-text)] hover:text-[var(--sb-navy)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Centres
      </Link>

      {centre.verificationStatus === "demo" && (
        <DemoBanner message="This training centre record is DEMO DATA. Do not treat the address or coordinates as an active PMKVY centre." />
      )}

      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-6 shadow-navy space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="rounded-full border border-[var(--sb-green)]/30 bg-[var(--sb-green)]/5 px-3 py-1 text-xs font-bold text-[var(--sb-green)]">
                {centre.state}
              </span>
              <StatusBadge
                status={
                  centre.verificationStatus === "verified"
                    ? "success"
                    : centre.verificationStatus === "demo"
                    ? "demo"
                    : "info"
                }
                label={centre.verificationStatus.toUpperCase()}
              />
            </div>
            <h1 className="text-2xl font-extrabold text-[var(--sb-navy)]">
              {centre.centreName}
            </h1>
          </div>

          {directionsUrl && (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-xs font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)]"
            >
              Open Directions <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {centre.description && (
          <p className="text-sm text-[var(--sb-secondary-text)]">{centre.description}</p>
        )}

        <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-gray-100 text-sm">
          <div className="space-y-1">
            <p className="label-tech text-xs text-[var(--sb-navy)]">Location</p>
            <p className="text-[var(--sb-secondary-text)] flex items-start gap-1.5">
              <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
              <span>
                {centre.address ? `${centre.address}, ` : ""}
                {centre.city}
                {centre.district ? `, ${centre.district}` : ""}, {centre.state}
                {centre.pinCode ? ` - ${centre.pinCode}` : ""}
              </span>
            </p>
            {hasCoords && (
              <p className="text-xs text-gray-500">
                Coordinates: {centre.latitude}, {centre.longitude}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <p className="label-tech text-xs text-[var(--sb-navy)]">Contact & Availability</p>
            {centre.contactInformation?.verified ? (
              <>
                {centre.contactInformation.phone && (
                  <p className="text-xs flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" /> {centre.contactInformation.phone}
                  </p>
                )}
                {centre.contactInformation.email && (
                  <p className="text-xs flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" /> {centre.contactInformation.email}
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-gray-500 italic">
                Verified contact details unavailable in SkillBridge AI.
              </p>
            )}
            <p className="text-xs text-gray-500">
              Batch/Seat Availability:{" "}
              {centre.availabilityStatus === "verified_open"
                ? "Verified Open"
                : "Unavailable in SkillBridge AI — check official portal"}
            </p>
            <div className="pt-2 flex flex-wrap gap-2">
              <a
                href={OFFICIAL_PORTALS.SIDH.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--sb-blue-hover)]"
              >
                Find Official Centres on SIDH <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={OFFICIAL_PORTALS.NSDC.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-[var(--sb-navy)] hover:bg-gray-50"
              >
                NSDC Resources <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Courses offered */}
      <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-white p-6 shadow-navy-sm space-y-3">
        <h2 className="text-lg font-extrabold text-[var(--sb-navy)]">
          Courses Offered ({courses.length})
        </h2>
        {courses.length === 0 ? (
          <p className="text-sm text-[var(--sb-secondary-text)]">
            No active courses linked to this centre.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {courses.map((c) => (
              <Link
                key={c._id}
                href={`/courses/${c._id}`}
                className="rounded-xl border border-gray-200 p-4 hover:border-[var(--sb-blue)] transition-colors flex items-start gap-3"
              >
                <GraduationCap className="h-5 w-5 text-[var(--sb-blue)] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-sm text-[var(--sb-navy)]">{c.courseName}</p>
                  <p className="text-xs text-[var(--sb-secondary-text)] mt-0.5">
                    {c.nsqfLevel ? `NSQF ${c.nsqfLevel} • ` : ""}
                    {c.duration ? `${c.duration} ${c.durationUnit}` : ""}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs text-gray-600 space-y-1">
        <div className="flex items-center gap-1.5 font-bold text-gray-500 uppercase">
          <Info className="h-4 w-4" /> Source & Provenance
        </div>
        <p>Source: {centre.sourceInformation?.name ?? "Not specified"}</p>
        {centre.lastUpdatedAt && (
          <p>Last Updated: {new Date(centre.lastUpdatedAt).toLocaleDateString("en-IN")}</p>
        )}
      </div>
    </div>
  );
}
