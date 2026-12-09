/**
 * Verified Official Government Skill Opportunities Seed
 *
 * Contains ONLY publicly verifiable programmes and official portal discovery
 * destinations confirmed on Skill India Digital Hub (SIDH), NSDC, and
 * NCVET KaushalVerse. Never fabricates live batch dates, seat counts, or
 * course-specific URLs.
 */

import path from "node:path";
import dns from "node:dns";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { Opportunity } from "../models/Opportunity";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dns.setServers(["8.8.8.8", "1.1.1.1"]);

export const VERIFIED_OFFICIAL_OPPORTUNITIES = [
  {
    title: "PMKVY 4.0 — Short Term Training (STT)",
    slug: "pmkvy-4-short-term-training-stt",
    description:
      "Flagship MSDE/NSDC outcome-based classroom and practical training programme for school/college dropouts and unemployed youth, aligned with NSQF job roles across 30+ sectors. Check live local batches and eligibility via Aadhaar e-KYC on Skill India Digital Hub.",
    occupationTitle: "Multi-Sector NSQF Job Roles",
    sector: "Cross-Sector Skilling",
    requiredSkills: ["NSQF Job Role Competencies", "Soft Skills", "Digital Literacy"],
    enrolmentStatus: "unknown" as const,
    officialSource: "Skill India Digital Hub (SIDH)",
    officialUrl: "https://www.skillindiadigital.gov.in/",
    sourceType: "portal_discovery" as const,
    pmkvyAssociated: true,
    verificationStatus: "verified" as const,
  },
  {
    title: "PMKVY 4.0 — Recognition of Prior Learning (RPL)",
    slug: "pmkvy-4-recognition-of-prior-learning-rpl",
    description:
      "Official assessment and NSQF certification pathway under PMKVY 4.0 for workers who already possess practical or informal experience in a trade. Confirm centre and batch availability on Skill India Digital Hub.",
    occupationTitle: "Experienced Trade & Vocational Workers",
    sector: "Cross-Sector Skilling",
    requiredSkills: ["Prior Trade Experience", "Domain Assessment Readiness"],
    enrolmentStatus: "unknown" as const,
    officialSource: "Skill India Digital Hub (SIDH)",
    officialUrl: "https://www.skillindiadigital.gov.in/",
    sourceType: "portal_discovery" as const,
    pmkvyAssociated: true,
    verificationStatus: "verified" as const,
  },
  {
    title: "PMKVY 4.0 — Future Skills & Industry 4.0 Programmes",
    slug: "pmkvy-4-future-skills-industry-4",
    description:
      "Industry 4.0 skilling tracks highlighted under PMKVY 4.0 covering emerging technologies including AI, Robotics, IoT, Drone Technology, Mechatronics, and Green Jobs. Check active batches on SIDH / NSDC.",
    occupationTitle: "Emerging Technology & Industry 4.0 Roles",
    sector: "IT-ITeS & Emerging Tech",
    requiredSkills: ["Artificial Intelligence", "Internet of Things", "Robotics", "Drone Technology"],
    enrolmentStatus: "unknown" as const,
    officialSource: "National Skill Development Corporation (NSDC)",
    officialUrl: "https://nsdcindia.org/",
    sourceType: "portal_discovery" as const,
    pmkvyAssociated: true,
    verificationStatus: "verified" as const,
  },
  {
    title: "PMKVY 4.0 — Special Projects",
    slug: "pmkvy-4-special-projects",
    description:
      "Customised PMKVY 4.0 training initiatives aligned with government bodies, institutions, or industry partners for specialised job roles and geographies.",
    occupationTitle: "Specialised Sector Job Roles",
    sector: "Specialised Trades",
    requiredSkills: ["Domain-Specific Vocational Skills"],
    enrolmentStatus: "unknown" as const,
    officialSource: "National Skill Development Corporation (NSDC)",
    officialUrl: "https://nsdcindia.org/",
    sourceType: "portal_discovery" as const,
    pmkvyAssociated: true,
    verificationStatus: "verified" as const,
  },
  {
    title: "National Apprenticeship Promotion Scheme (NAPS)",
    slug: "national-apprenticeship-promotion-scheme-naps",
    description:
      "Central apprenticeship scheme accessible via Skill India Digital Hub supporting on-the-job training with establishments. Separate from PMKVY.",
    occupationTitle: "Apprentice Trainees",
    sector: "Apprenticeship & On-the-Job Training",
    requiredSkills: ["Workplace Readiness", "Technical Trade Fundamentals"],
    enrolmentStatus: "unknown" as const,
    officialSource: "Skill India Digital Hub (SIDH)",
    officialUrl: "https://www.skillindiadigital.gov.in/",
    sourceType: "portal_discovery" as const,
    pmkvyAssociated: false,
    verificationStatus: "verified" as const,
  },
  {
    title: "KaushalVerse NQR — NSQF Qualification Repository",
    slug: "kaushalverse-nqr-qualification-repository",
    description:
      "Official NCVET qualification repository (migrated from nqr.gov.in) to inspect NSQF levels, Qualification Packs (QP), and National Occupational Standards (NOS). Qualifications listed here are not automatically PMKVY-funded.",
    occupationTitle: "All NSQF-Aligned Occupations",
    sector: "National Qualification Packs",
    requiredSkills: ["NSQF Occupational Standards", "NOS Competencies"],
    enrolmentStatus: "unknown" as const,
    officialSource: "NCVET KaushalVerse NQR",
    officialUrl: "https://kaushalverse.ncvet.gov.in/homepage/repository",
    sourceType: "portal_discovery" as const,
    pmkvyAssociated: false,
    verificationStatus: "verified" as const,
  },
];

export async function seedVerifiedOpportunities(): Promise<number> {
  const now = new Date();
  let count = 0;
  for (const item of VERIFIED_OFFICIAL_OPPORTUNITIES) {
    await Opportunity.updateOne(
      { slug: item.slug },
      { $set: { ...item, lastVerifiedAt: now, isActive: true } },
      { upsert: true }
    );
    count += 1;
  }
  return count;
}

if (require.main === module) {
  (async () => {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI missing");
    await mongoose.connect(uri);
    const n = await seedVerifiedOpportunities();
    console.log(`✅ Upserted ${n} verified official portal opportunities.`);
    await mongoose.disconnect();
  })().catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  });
}
