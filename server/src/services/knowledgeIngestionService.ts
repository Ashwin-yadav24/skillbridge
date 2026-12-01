/**
 * SkillBridge AI — Knowledge Ingestion Pipeline (Phase 9)
 *
 * Indexes approved PDF, DOCX, CSV, text documents, and database entities
 * (Occupation, Course, Skill, TrainingCentre) into KnowledgeDocument + KnowledgeChunk.
 *
 * SECURITY:
 * - Never embeds private student resumes into the shared knowledge base.
 * - Uses SHA-256 contentHash to prevent duplicate ingestion.
 */

import crypto from "crypto";
import { parse as csvParse } from "csv-parse/sync";
import { parsePdf, parseDocx } from "./parseService";
import {
  EMBEDDING_MODEL,
  chunkText,
  cleanDocumentText,
  generateEmbedding,
} from "./embeddingService";
import {
  KnowledgeDocument,
  type IKnowledgeDocument,
  type KnowledgeCategory,
} from "../models/KnowledgeDocument";
import { KnowledgeChunk } from "../models/KnowledgeChunk";
import "../models/Sector";
import { Occupation } from "../models/Occupation";
import { OccupationSkill } from "../models/OccupationSkill";
import { Course } from "../models/Course";
import { CourseSkill } from "../models/CourseSkill";
import { Skill } from "../models/Skill";
import { TrainingCentre } from "../models/TrainingCentre";

export interface IngestDocumentInput {
  title: string;
  category: KnowledgeCategory;
  verificationStatus: "demo" | "imported" | "verified" | "pending";
  sourceUrl?: string;
  officialIdentifier?: string;
  sectorName?: string;
  nsqfLevel?: number;
  qualificationCode?: string;
  fileType: "pdf" | "docx" | "csv" | "text" | "db_sync";
  rawText?: string;
  buffer?: Buffer;
  chunkSize?: number;
  overlap?: number;
  referenceId?: string;
  referenceModel?: "Occupation" | "Course" | "Skill" | "TrainingCentre";
  skipEmbedding?: boolean;
}

export interface IngestResult {
  document: IKnowledgeDocument;
  duplicate: boolean;
  chunksCreated: number;
  embeddedChunks: number;
}

export async function extractTextForKnowledge(
  fileType: "pdf" | "docx" | "csv" | "text" | "db_sync",
  buffer?: Buffer,
  rawText?: string
): Promise<string> {
  if (rawText && rawText.trim()) return cleanDocumentText(rawText);
  if (!buffer) throw new Error("Either file buffer or rawText is required.");

  if (fileType === "pdf") {
    const res = await parsePdf(buffer);
    return cleanDocumentText(res.text);
  }
  if (fileType === "docx") {
    const res = await parseDocx(buffer);
    return cleanDocumentText(res.text);
  }
  if (fileType === "csv") {
    const rows = csvParse(buffer, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as Record<string, unknown>[];
    return rows
      .map((row) =>
        Object.entries(row)
          .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "")
          .map(([k, v]) => `${k}: ${String(v)}`)
          .join(" | ")
      )
      .join("\n");
  }
  return cleanDocumentText(buffer.toString("utf-8"));
}

export type EmbeddingFn = (text: string) => Promise<number[] | null>;

export async function ingestKnowledgeDocument(
  input: IngestDocumentInput,
  embedFn: EmbeddingFn = generateEmbedding
): Promise<IngestResult> {
  const text = await extractTextForKnowledge(
    input.fileType,
    input.buffer,
    input.rawText
  );

  if (!text || text.length < 10) {
    throw new Error("Extracted document text is empty or too short.");
  }

  const contentHash = crypto
    .createHash("sha256")
    .update(`${input.category}:${input.title}:${text}`)
    .digest("hex");

  const existing = await KnowledgeDocument.findOne({ contentHash });
  if (existing) {
    return {
      document: existing,
      duplicate: true,
      chunksCreated: existing.chunkCount,
      embeddedChunks: 0,
    };
  }

  const doc = await KnowledgeDocument.create({
    title: input.title,
    sourceUrl: input.sourceUrl,
    officialIdentifier: input.officialIdentifier,
    category: input.category,
    verificationStatus: input.verificationStatus,
    contentHash,
    fileType: input.fileType,
    ingestionStatus: "pending",
    referenceId: input.referenceId,
    referenceModel: input.referenceModel,
    lastUpdatedAt: new Date(),
  });

  try {
    const chunks = chunkText(text, {
      chunkSize: input.chunkSize ?? 900,
      overlap: input.overlap ?? 150,
    });

    let embeddedChunks = 0;
    const chunkDocs = [];

    for (const ch of chunks) {
      const vec = input.skipEmbedding ? null : await embedFn(ch.content);
      if (vec && vec.length > 0) embeddedChunks++;

      chunkDocs.push({
        documentId: doc._id,
        chunkIndex: ch.chunkIndex,
        content: ch.content,
        pageNumber: ch.pageNumber,
        sectionTitle: ch.sectionTitle,
        sourceTitle: input.title,
        sourceUrl: input.sourceUrl,
        officialIdentifier: input.officialIdentifier,
        category: input.category,
        verificationStatus: input.verificationStatus,
        referenceId: input.referenceId,
        referenceModel: input.referenceModel,
        sectorName: input.sectorName,
        nsqfLevel: input.nsqfLevel,
        qualificationCode: input.qualificationCode,
        embedding: vec ?? [],
        embeddingModel: vec ? EMBEDDING_MODEL : undefined,
        lastUpdatedAt: new Date(),
      });
    }

    if (chunkDocs.length > 0) {
      await KnowledgeChunk.insertMany(chunkDocs);
    }

    doc.chunkCount = chunkDocs.length;
    doc.ingestionStatus = "indexed";
    doc.lastUpdatedAt = new Date();
    await doc.save();

    return {
      document: doc,
      duplicate: false,
      chunksCreated: chunkDocs.length,
      embeddedChunks,
    };
  } catch (err) {
    doc.ingestionStatus = "failed";
    doc.ingestionError = err instanceof Error ? err.message : "Ingestion error";
    await doc.save();
    throw err;
  }
}

export async function reindexKnowledgeDocument(
  documentId: string,
  embedFn: EmbeddingFn = generateEmbedding
): Promise<{ chunksUpdated: number; embeddedChunks: number }> {
  const chunks = await KnowledgeChunk.find({ documentId });
  let embeddedChunks = 0;

  for (const ch of chunks) {
    const vec = await embedFn(ch.content);
    if (vec && vec.length > 0) {
      ch.embedding = vec;
      ch.embeddingModel = EMBEDDING_MODEL;
      ch.lastUpdatedAt = new Date();
      await ch.save();
      embeddedChunks++;
    }
  }

  await KnowledgeDocument.findByIdAndUpdate(documentId, {
    $set: { ingestionStatus: "indexed", lastUpdatedAt: new Date() },
  });

  return { chunksUpdated: chunks.length, embeddedChunks };
}

/**
 * Sync active Occupations, Courses, Skills, and Training Centres into the shared
 * knowledge base. Never touches private student resumes.
 */
export async function syncDatabaseEntitiesToKnowledgeBase(
  embedFn: EmbeddingFn = generateEmbedding
): Promise<{ syncedDocuments: number; totalChunks: number; skippedDuplicates: number }> {
  let syncedDocuments = 0;
  let totalChunks = 0;
  let skippedDuplicates = 0;

  const [occupations, courses, skills, centres] = await Promise.all([
    Occupation.find({ isActive: true }).populate("sector", "name").lean(),
    Course.find({ isActive: true }).populate("sector", "name").lean(),
    Skill.find().limit(200).lean(),
    TrainingCentre.find({ isActive: true }).populate("availableCourses", "courseName").lean(),
  ]);

  for (const occ of occupations) {
    const sec = (occ.sector as unknown as { name?: string })?.name ?? "Unknown";
    const occSkills = await OccupationSkill.find({ occupationId: occ._id })
      .populate("skillId", "name")
      .lean();
    const skillNames = occSkills
      .map((os) => (os.skillId as unknown as { name?: string })?.name)
      .filter(Boolean);

    const text = [
      `Occupation: ${occ.title}`,
      `Sector: ${sec}${occ.subSector ? ` / ${occ.subSector}` : ""}`,
      occ.nsqfLevel ? `NSQF Level: ${occ.nsqfLevel}` : "",
      occ.qpCode ? `QP Code: ${occ.qpCode}` : "",
      occ.qualificationCode ? `Qualification Code: ${occ.qualificationCode}` : "",
      occ.minimumEducation ? `Minimum Education: ${occ.minimumEducation}` : "",
      occ.qualificationCriteria ? `Qualification Criteria: ${occ.qualificationCriteria}` : "",
      occ.description ? `Description: ${occ.description}` : "",
      skillNames.length > 0 ? `Required Competencies: ${skillNames.join(", ")}` : "",
      `Verification Status: ${occ.verificationStatus}`,
    ]
      .filter(Boolean)
      .join("\n");

    const r = await ingestKnowledgeDocument(
      {
        title: `Occupation: ${occ.title}`,
        category: "occupation",
        verificationStatus: occ.verificationStatus,
        sourceUrl: occ.sourceInformation?.url,
        officialIdentifier: occ.qpCode ?? occ.qualificationCode,
        sectorName: sec,
        nsqfLevel: occ.nsqfLevel,
        qualificationCode: occ.qualificationCode,
        fileType: "db_sync",
        rawText: text,
        referenceId: occ._id.toString(),
        referenceModel: "Occupation",
      },
      embedFn
    );
    if (r.duplicate) skippedDuplicates++;
    else {
      syncedDocuments++;
      totalChunks += r.chunksCreated;
    }
  }

  for (const c of courses) {
    const sec = (c.sector as unknown as { name?: string })?.name ?? "Unknown";
    const cSkills = await CourseSkill.find({ courseId: c._id })
      .populate("skillId", "name")
      .lean();
    const skNames = cSkills
      .map((cs) => (cs.skillId as unknown as { name?: string })?.name)
      .filter(Boolean);

    const text = [
      `Course: ${c.courseName}`,
      `Sector: ${sec}`,
      c.nsqfLevel ? `NSQF Level: ${c.nsqfLevel}` : "",
      c.duration ? `Duration: ${c.duration} ${c.durationUnit}` : "",
      c.eligibility ? `Eligibility: ${c.eligibility}` : "",
      c.description ? `Description: ${c.description}` : "",
      c.learningOutcomes?.length ? `Learning Outcomes: ${c.learningOutcomes.join("; ")}` : "",
      skNames.length ? `Skills Covered: ${skNames.join(", ")}` : "",
      `Verification Status: ${c.verificationStatus}`,
    ]
      .filter(Boolean)
      .join("\n");

    const r = await ingestKnowledgeDocument(
      {
        title: `Course: ${c.courseName}`,
        category: "course",
        verificationStatus: c.verificationStatus,
        sourceUrl: c.sourceInformation?.url,
        officialIdentifier: c.courseCode ?? c.qualificationCode,
        sectorName: sec,
        nsqfLevel: c.nsqfLevel,
        qualificationCode: c.qualificationCode,
        fileType: "db_sync",
        rawText: text,
        referenceId: c._id.toString(),
        referenceModel: "Course",
      },
      embedFn
    );
    if (r.duplicate) skippedDuplicates++;
    else {
      syncedDocuments++;
      totalChunks += r.chunksCreated;
    }
  }

  for (const sk of skills) {
    const text = [
      `Skill: ${sk.name}`,
      `Category: ${sk.category}`,
      sk.description ? `Description: ${sk.description}` : "",
      sk.synonyms?.length ? `Synonyms: ${sk.synonyms.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const r = await ingestKnowledgeDocument(
      {
        title: `Skill: ${sk.name}`,
        category: "skill",
        verificationStatus: sk.verificationStatus,
        fileType: "db_sync",
        rawText: text,
        referenceId: sk._id.toString(),
        referenceModel: "Skill",
      },
      embedFn
    );
    if (r.duplicate) skippedDuplicates++;
    else {
      syncedDocuments++;
      totalChunks += r.chunksCreated;
    }
  }

  for (const ctr of centres) {
    const courseNames = (ctr.availableCourses as unknown as Array<{ courseName?: string }>)
      .map((c) => c?.courseName)
      .filter(Boolean);

    const text = [
      `Training Centre: ${ctr.centreName}`,
      `Location: ${ctr.city}, ${ctr.state}${ctr.pinCode ? ` (${ctr.pinCode})` : ""}`,
      ctr.address ? `Address: ${ctr.address}` : "",
      courseNames.length ? `Courses Offered: ${courseNames.join(", ")}` : "",
      `Verification Status: ${ctr.verificationStatus}`,
    ]
      .filter(Boolean)
      .join("\n");

    const r = await ingestKnowledgeDocument(
      {
        title: `Training Centre: ${ctr.centreName}`,
        category: "centre",
        verificationStatus: ctr.verificationStatus,
        fileType: "db_sync",
        rawText: text,
        referenceId: ctr._id.toString(),
        referenceModel: "TrainingCentre",
      },
      embedFn
    );
    if (r.duplicate) skippedDuplicates++;
    else {
      syncedDocuments++;
      totalChunks += r.chunksCreated;
    }
  }

  return { syncedDocuments, totalChunks, skippedDuplicates };
}
