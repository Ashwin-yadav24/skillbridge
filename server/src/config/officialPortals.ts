/**
 * SkillBridge AI — Centralized Official Government Portal Configuration
 *
 * All external government portal URLs are maintained here so administrators
 * can update destinations without editing frontend components.
 *
 * NOTE: KaushalVerse is the official NQR qualification repository.
 */

export type ExternalPortalType = "SIDH" | "NQR" | "NSDC" | "OTHER";

export interface OfficialPortalConfig {
  type: ExternalPortalType;
  name: string;
  url: string;
  purpose: string;
}

export const OFFICIAL_PORTALS: Record<"SIDH" | "NQR" | "NSDC", OfficialPortalConfig> = {
  SIDH: {
    type: "SIDH",
    name: "Skill India Digital Hub (SIDH)",
    url: "https://www.skillindiadigital.gov.in/",
    purpose:
      "Explore official skill courses, training centres, and government skilling opportunities.",
  },
  NQR: {
    type: "NQR",
    name: "KaushalVerse NQR Qualification Repository",
    url: "https://kaushalverse.ncvet.gov.in/homepage/repository",
    purpose:
      "Search official qualifications, NSQF levels, and qualification pack records.",
  },
  NSDC: {
    type: "NSDC",
    name: "National Skill Development Corporation (NSDC)",
    url: "https://nsdcindia.org/",
    purpose:
      "Explore skill development resources and accredited training partner information.",
  },
};

export const APPROVED_OFFICIAL_PORTAL_DOMAINS = [
  "skillindiadigital.gov.in",
  "www.skillindiadigital.gov.in",
  "kaushalverse.ncvet.gov.in",
  "nsdcindia.org",
  "www.nsdcindia.org",
] as const;

/**
 * Validate that an official portal URL uses HTTPS and belongs to an approved domain.
 */
export function isApprovedOfficialPortalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return APPROVED_OFFICIAL_PORTAL_DOMAINS.some(
      (domain) => host === domain || host.endsWith(`.${domain}`)
    );
  } catch {
    return false;
  }
}
