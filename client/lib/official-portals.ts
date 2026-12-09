export type ExternalPortalType = "SIDH" | "NQR" | "NSDC" | "OTHER";

export interface OfficialPortalConfig {
  type: ExternalPortalType;
  name: string;
  shortName: string;
  url: string;
  purpose: string;
}

export interface ResolvedOfficialPortal {
  portalName: string;
  portalUrl: string;
  portalType: ExternalPortalType;
  isDirectVerifiedLink: boolean;
  helperNotice: string;
}

export const OFFICIAL_PORTALS: Record<"SIDH" | "NQR" | "NSDC", OfficialPortalConfig> = {
  SIDH: {
    type: "SIDH",
    name: "Skill India Digital Hub",
    shortName: "SIDH",
    url: "https://www.skillindiadigital.gov.in/",
    purpose: "Explore skill courses, skill centres, and PMKVY-related opportunities.",
  },
  NQR: {
    type: "NQR",
    name: "KaushalVerse NQR Qualification Repository",
    shortName: "KaushalVerse NQR",
    url: "https://kaushalverse.ncvet.gov.in/homepage/repository",
    purpose: "Search qualifications, check NSQF levels, and review official qualification records.",
  },
  NSDC: {
    type: "NSDC",
    name: "National Skill Development Corporation (NSDC)",
    shortName: "NSDC",
    url: "https://nsdcindia.org/",
    purpose: "Explore skill development information and training partner resources.",
  },
};

export function resolveCoursePortalFallback(course: {
  externalPortalName?: string;
  externalPortalUrl?: string;
  externalPortalType?: ExternalPortalType;
  externalSearchUrl?: string;
  externalLinkVerified?: boolean;
  resolvedPortal?: ResolvedOfficialPortal;
  verificationStatus?: string;
  qualificationCode?: string;
  qpCode?: string;
}): ResolvedOfficialPortal {
  if (course.resolvedPortal?.portalUrl) {
    return course.resolvedPortal;
  }

  const isDemo = course.verificationStatus === "demo";

  if (course.externalLinkVerified && course.externalPortalUrl) {
    return {
      portalName:
        course.externalPortalName ||
        (course.externalPortalType && course.externalPortalType !== "OTHER"
          ? OFFICIAL_PORTALS[course.externalPortalType].name
          : "Official Government Portal"),
      portalUrl: course.externalPortalUrl,
      portalType: course.externalPortalType || "SIDH",
      isDirectVerifiedLink: true,
      helperNotice: isDemo
        ? "Demo course — Visit the official portal to check current availability."
        : "Verified official portal link. Check live enrollment and batch availability on the portal.",
    };
  }

  if (course.externalPortalType === "NQR" || (!course.externalPortalType && (course.qualificationCode || course.qpCode))) {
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

  if (course.externalPortalType === "NSDC") {
    return {
      portalName: OFFICIAL_PORTALS.NSDC.name,
      portalUrl: OFFICIAL_PORTALS.NSDC.url,
      portalType: "NSDC",
      isDirectVerifiedLink: false,
      helperNotice: isDemo
        ? "Demo course — Visit the official portal to check current availability."
        : "Search for this course on the official portal.",
    };
  }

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
