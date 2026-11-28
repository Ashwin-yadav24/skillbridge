/**
 * SkillBridge AI — Phase 7 Demo Seed Script
 *
 * Seeds clearly labelled DEMO courses, CourseSkill mappings, and DEMO training centres.
 * Run with: npx tsx src/scripts/seedPhase7Demo.ts
 */

import mongoose from "mongoose";
import path from "path";
import dotenv from "dotenv";
import { Sector } from "../models/Sector";
import { Skill } from "../models/Skill";
import { Course } from "../models/Course";
import { CourseSkill } from "../models/CourseSkill";
import { TrainingCentre } from "../models/TrainingCentre";
import demoData from "../data/demo-courses-centres.json";

dotenv.config({ path: path.join(__dirname, "../../.env") });

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error("❌ MONGODB_URI not set in .env");
  process.exit(1);
}

function slugify(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function normalizeSkillName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, " ");
}

async function main() {
  await mongoose.connect(MONGODB_URI as string);
  console.log("✅ Connected to MongoDB");

  const forceReseed = process.env.FORCE_RESEED === "true";
  if (!forceReseed) {
    const existing = await Course.countDocuments({ verificationStatus: "demo" });
    if (existing > 0) {
      console.log(`ℹ️  Found ${existing} existing demo course(s). Skipping seed.`);
      await mongoose.disconnect();
      return;
    }
  } else {
    const demoCourses = await Course.find({ verificationStatus: "demo" }).select("_id").lean();
    const ids = demoCourses.map((c) => c._id);
    await CourseSkill.deleteMany({ courseId: { $in: ids } });
    await Course.deleteMany({ verificationStatus: "demo" });
    await TrainingCentre.deleteMany({ verificationStatus: "demo" });
    console.log("🗑️  Cleared existing Phase 7 demo records.");
  }

  const slugToCourseId = new Map<string, mongoose.Types.ObjectId>();
  let courseCount = 0;
  let linkCount = 0;

  for (const c of demoData.courses) {
    const sectorSlug = slugify(c.sector);
    const sectorDoc = await Sector.findOneAndUpdate(
      { slug: sectorSlug },
      {
        $setOnInsert: {
          name: c.sector,
          slug: sectorSlug,
          description: `${c.sector} sector — DEMO data`,
          isActive: true,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    const courseDoc = await Course.findOneAndUpdate(
      { slug: c.slug },
      {
        $set: {
          courseName: c.courseName,
          slug: c.slug,
          description: c.description,
          sector: sectorDoc._id,
          nsqfLevel: c.nsqfLevel,
          duration: c.duration,
          durationUnit: c.durationUnit,
          learningOutcomes: c.learningOutcomes,
          skillsCovered: c.skills.map((s) => s.name),
          eligibility: c.eligibility,
          schemeAssociations: c.schemeAssociations,
          providerInformation: { name: c.providerName },
          sourceInformation: {
            name: "SkillBridge Demo Data",
            url: "https://skillbridge.demo/courses",
            identifier: `DEMO-COURSE-${c.slug.toUpperCase()}`,
            importedAt: new Date(),
          },
          verificationStatus: "demo",
          lastUpdatedAt: new Date(),
          isActive: true,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    slugToCourseId.set(c.slug, courseDoc._id);
    courseCount++;

    for (const sk of c.skills) {
      const norm = normalizeSkillName(sk.name);
      const skillDoc = await Skill.findOneAndUpdate(
        { normalizedName: norm },
        {
          $setOnInsert: {
            name: sk.name,
            normalizedName: norm,
            category: "General",
            verificationStatus: "demo",
            sourceInformation: {
              name: "SkillBridge Demo Data",
              importedAt: new Date(),
            },
          },
        },
        { upsert: true, returnDocument: "after" }
      );

      await CourseSkill.findOneAndUpdate(
        { courseId: courseDoc._id, skillId: skillDoc._id },
        {
          $set: {
            learningOutcome: sk.outcome,
            coverageLevel: sk.coverageLevel,
            sourceReference: "SkillBridge Demo Data",
          },
        },
        { upsert: true }
      );
      linkCount++;
    }
  }

  let centreCount = 0;
  for (const tc of demoData.centres) {
    const courseIds = tc.courseSlugs
      .map((s) => slugToCourseId.get(s))
      .filter((id): id is mongoose.Types.ObjectId => Boolean(id));

    await TrainingCentre.findOneAndUpdate(
      { centreName: tc.centreName },
      {
        $set: {
          centreName: tc.centreName,
          description: tc.description,
          address: tc.address,
          city: tc.city,
          district: tc.district,
          state: tc.state,
          pinCode: tc.pinCode,
          latitude: tc.latitude,
          longitude: tc.longitude,
          location: {
            type: "Point",
            coordinates: [tc.longitude, tc.latitude],
          },
          contactInformation: { verified: false },
          affiliatedSchemes: tc.affiliatedSchemes,
          availableCourses: courseIds,
          availabilityStatus: "demo",
          sourceInformation: {
            name: "SkillBridge Demo Data",
            url: "https://skillbridge.demo/centres",
            importedAt: new Date(),
          },
          verificationStatus: "demo",
          lastUpdatedAt: new Date(),
          isActive: true,
        },
      },
      { upsert: true, returnDocument: "after" }
    );
    centreCount++;
  }

  console.log(`✅ Phase 7 seed complete:`);
  console.log(`   Demo Courses : ${courseCount}`);
  console.log(`   CourseSkills : ${linkCount}`);
  console.log(`   Demo Centres : ${centreCount}`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("❌ Phase 7 seed error:", err);
  process.exit(1);
});
