/**
 * SkillBridge AI — Semantic Search Service (Phase 9)
 *
 * Uses Gemini `gemini-embedding-001` embeddings + cosine similarity over
 * filtered KnowledgeChunks, with a clearly labelled keyword fallback when
 * embeddings are unavailable.
 *
 * Enforces Java vs JavaScript distinction in keyword boosting.
 */

import { KnowledgeChunk } from "../models/KnowledgeChunk";
import type { KnowledgeCategory } from "../models/KnowledgeDocument";
import { cosineSimilarity, generateEmbedding } from "./embeddingService";
import type { EmbeddingFn } from "./knowledgeIngestionService";

export interface SemanticSearchFilters {
  category?: KnowledgeCategory;
  sector?: string;
  nsqfLevel?: number;
  qualificationCode?: string;
  verificationStatus?: "demo" | "imported" | "verified" | "pending";
  limit?: number;
}

export interface SemanticSearchHit {
  chunkId: string;
  documentId: string;
  sourceTitle: string;
  sourceUrl?: string;
  officialIdentifier?: string;
  category: KnowledgeCategory;
  verificationStatus: string;
  referenceId?: string;
  referenceModel?: string;
  sectorName?: string;
  nsqfLevel?: number;
  qualificationCode?: string;
  pageNumber?: number;
  sectionTitle?: string;
  content: string;
  relevanceScore: number; // 0 - 100
  retrievalMethod: "vector_cosine" | "keyword_fallback";
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+.#\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

/**
 * Compute keyword overlap score while keeping Java and JavaScript strictly separate.
 */
export function computeKeywordScore(query: string, content: string, title: string): number {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) return 0;

  const haystackTokens = new Set([...tokenize(content), ...tokenize(title)]);
  let hits = 0;

  for (const qt of qTokens) {
    if (haystackTokens.has(qt)) {
      hits++;
    }
  }

  const base = hits / qTokens.length;
  const titleLower = title.toLowerCase();
  const qLower = query.toLowerCase().trim();

  // Exact word-boundary boost (prevents "java" from boosting "javascript")
  const wordRegex = new RegExp(`\\b${qLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
  const titleBoost = wordRegex.test(titleLower) ? 0.25 : 0;

  return Math.min(1, base * 0.75 + titleBoost);
}

export async function semanticSearch(
  query: string,
  filters: SemanticSearchFilters = {},
  embedFn: EmbeddingFn = generateEmbedding
): Promise<{
  results: SemanticSearchHit[];
  retrievalMethod: "vector_cosine" | "keyword_fallback";
}> {
  const limit = Math.min(30, Math.max(1, filters.limit ?? 8));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mongoFilter: Record<string, any> = {};
  if (filters.category) mongoFilter.category = filters.category;
  if (filters.sector) mongoFilter.sectorName = { $regex: filters.sector, $options: "i" };
  if (filters.nsqfLevel !== undefined) mongoFilter.nsqfLevel = filters.nsqfLevel;
  if (filters.qualificationCode) {
    mongoFilter.qualificationCode = { $regex: filters.qualificationCode, $options: "i" };
  }
  if (filters.verificationStatus) {
    mongoFilter.verificationStatus = filters.verificationStatus;
  }

  const candidates = await KnowledgeChunk.find(mongoFilter)
    .limit(500)
    .lean();

  if (candidates.length === 0) {
    return { results: [], retrievalMethod: "keyword_fallback" };
  }

  const queryVec = await embedFn(query);
  const hasVectorCandidates =
    Boolean(queryVec && queryVec.length > 0) &&
    candidates.some((c) => Array.isArray(c.embedding) && c.embedding.length > 0);

  const retrievalMethod: "vector_cosine" | "keyword_fallback" = hasVectorCandidates
    ? "vector_cosine"
    : "keyword_fallback";

  const scored: SemanticSearchHit[] = [];

  for (const ch of candidates) {
    let score01 = 0;

    if (
      retrievalMethod === "vector_cosine" &&
      queryVec &&
      Array.isArray(ch.embedding) &&
      ch.embedding.length === queryVec.length
    ) {
      const cos = Math.max(0, cosineSimilarity(queryVec, ch.embedding));
      const kw = computeKeywordScore(query, ch.content, ch.sourceTitle);
      score01 = cos * 0.8 + kw * 0.2;
    } else {
      score01 = computeKeywordScore(query, ch.content, ch.sourceTitle);
    }

    // Filter out complete noise when using keyword fallback
    if (retrievalMethod === "keyword_fallback" && score01 < 0.15) {
      continue;
    }

    scored.push({
      chunkId: ch._id.toString(),
      documentId: ch.documentId.toString(),
      sourceTitle: ch.sourceTitle,
      sourceUrl: ch.sourceUrl,
      officialIdentifier: ch.officialIdentifier,
      category: ch.category,
      verificationStatus: ch.verificationStatus,
      referenceId: ch.referenceId?.toString(),
      referenceModel: ch.referenceModel,
      sectorName: ch.sectorName,
      nsqfLevel: ch.nsqfLevel,
      qualificationCode: ch.qualificationCode,
      pageNumber: ch.pageNumber,
      sectionTitle: ch.sectionTitle,
      content: ch.content,
      relevanceScore: Math.round(Math.min(1, score01) * 1000) / 10,
      retrievalMethod,
    });
  }

  scored.sort((a, b) => b.relevanceScore - a.relevanceScore);
  return {
    results: scored.slice(0, limit),
    retrievalMethod,
  };
}
