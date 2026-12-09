/**
 * SkillBridge AI — Smart Official Portal Selection Service
 *
 * Determines the most appropriate official government portal destination
 * for a course without fabricating course-specific URLs or inferring PMKVY status.
 */

import {
  OFFICIAL_PORTALS,
  isApprovedOfficialPortalUrl,
  type ExternalPortalType,
} from "../config/officialPortals";

export interface PortalSelectionInput {
  verificationStatus?: string;
  qualificationCode?: string;
  qpCode?: string;
  externalPortalName?: string;
  externalPortalUrl?: string;
  externalPortalType?: ExternalPortalType;
  externalSearchUrl?: string;
  externalLinkVerified?: boolean;
}

export interface SelectedPortalDestination {
  portalName: string;
  portalUrl: string;
  portalType: ExternalPortalType;
  isDirectVerifiedLink: boolean;
  helperNotice: string;
}

export function selectOfficialPortalForCourse(
  course: PortalSelectionInput
): SelectedPortalDestination {
  const isDemo = course.verificationStatus === "demo";

  // 1. Verified course-specific SIDH URL
  if (
    course.externalPortalType === "SIDH" &&
    course.externalLinkVerified &&
    course.externalPortalUrl &&
    isApprovedOfficialPortalUrl(course.externalPortalUrl)
  ) {
    return {
      portalName: course.externalPortalName || OFFICIAL_PORTALS.SIDH.name,
      portalUrl: course.externalPortalUrl,
      portalType: "SIDH",
      isDirectVerifiedLink: true,
      helperNotice: "Verified official Skill India Digital Hub course page.",
    };
  }

  // 2. Verified qualification repository link (KaushalVerse NQR)
  if (
    course.externalPortalType === "NQR" &&
    course.externalLinkVerified &&
    course.externalPortalUrl &&
    isApprovedOfficialPortalUrl(course.externalPortalUrl)
  ) {
    return {
      portalName: course.externalPortalName || OFFICIAL_PORTALS.NQR.name,
      portalUrl: course.externalPortalUrl,
      portalType: "NQR",
      isDirectVerifiedLink: true,
      helperNotice: "Verified official KaushalVerse NQR qualification link.",
    };
  }

  // 3. Any other verified approved official link
  if (
    course.externalLinkVerified &&
    course.externalPortalUrl &&
    isApprovedOfficialPortalUrl(course.externalPortalUrl)
  ) {
    return {
      portalName: course.externalPortalName || "Official Skilling Portal",
      portalUrl: course.externalPortalUrl,
      portalType: course.externalPortalType ?? "OTHER",
      isDirectVerifiedLink: true,
      helperNotice: "Verified official portal link.",
    };
  }

  // 4. Fallback: if course carries a qualification/QP code, point to KaushalVerse repository
  if (course.qualificationCode || course.qpCode) {
    return {
      portalName: OFFICIAL_PORTALS.NQR.name,
      portalUrl: OFFICIAL_PORTALS.NQR.url,
      portalType: "NQR",
      isDirectVerifiedLink: false,
      helperNotice: isDemo
        ? "Demo course — Visit the official portal to check current availability."
        : "Search for this course on the official portal.",
    };
  }

  // 5. General fallback: Skill India Digital Hub homepage
  return {
    portalName: OFFICIAL_PORTALS.SIDH.name,
    portalUrl: OFFICIAL_PORTALS.SIDH.url,
    portalType: "SIDH",
    isDirectVerifiedLink: false,
    helperNotice: isDemo
      ? "Demo course — Visit the official portal to check current availability."
      : "Search for this course on the official portal.",
  };
}
