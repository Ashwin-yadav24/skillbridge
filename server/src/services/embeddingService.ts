/**
 * SkillBridge AI — Embedding & Chunking Service (Phase 9)
 *
 * Uses Gemini `gemini-embedding-001` (3072-dim vectors) on the backend.
 * Provides configurable text chunking and cosine similarity scoring.
 */

/* eslint-disable @typescript-eslint/no-require-imports */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { GoogleGenAI } = require("@google/genai") as { GoogleGenAI: new (opts: { apiKey: string }) => any };

export const EMBEDDING_MODEL = "gemini-embedding-001" as const;

export interface ChunkOptions {
  chunkSize?: number;
  overlap?: number;
}

export interface TextChunk {
  chunkIndex: number;
  content: string;
  pageNumber?: number;
  sectionTitle?: string;
}

/**
 * Clean and normalize document text without altering meaning.
 */
export function cleanDocumentText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Split long text into overlapping chunks along word/sentence boundaries
 * while preserving optional page markers (e.g. "--- Page 2 ---" or "[Page 2]").
 */
export function chunkText(
  rawText: string,
  options: ChunkOptions = {}
): TextChunk[] {
  const chunkSize = Math.max(200, Math.min(3000, options.chunkSize ?? 900));
  const overlap = Math.max(0, Math.min(chunkSize - 50, options.overlap ?? 150));

  const cleaned = cleanDocumentText(rawText);
  if (!cleaned) return [];

  const chunks: TextChunk[] = [];
  let start = 0;
  let index = 0;
  let currentPage: number | undefined = 1;

  while (start < cleaned.length) {
    let end = Math.min(cleaned.length, start + chunkSize);

    // Prefer breaking at a newline or space if not at end of text
    if (end < cleaned.length) {
      const lastNewline = cleaned.lastIndexOf("\n", end);
      const lastSpace = cleaned.lastIndexOf(" ", end);
      const breakAt = lastNewline > start + chunkSize * 0.5 ? lastNewline : lastSpace;
      if (breakAt > start + chunkSize * 0.4) {
        end = breakAt;
      }
    }

    const slice = cleaned.slice(start, end).trim();
    if (slice.length > 0) {
      const pageMatch = slice.match(/(?:page|p\.)\s*(\d+)/i);
      if (pageMatch) {
        const parsedPage = parseInt(pageMatch[1], 10);
        if (!Number.isNaN(parsedPage) && parsedPage > 0) currentPage = parsedPage;
      }

      const firstLine = slice.split("\n")[0]?.trim();
      const sectionTitle =
        firstLine && firstLine.length <= 80 && !firstLine.endsWith(".")
          ? firstLine.replace(/^#+\s*/, "")
          : undefined;

      chunks.push({
        chunkIndex: index++,
        content: slice,
        pageNumber: currentPage,
        sectionTitle,
      });
    }

    if (end >= cleaned.length) break;
    start = Math.max(start + 1, end - overlap);
  }

  return chunks;
}

/**
 * Compute cosine similarity between two numeric vectors.
 * Returns a value in [-1, 1] (or 0 if vectors are empty/mismatched).
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a?.length || !b?.length || a.length !== b.length) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

/**
 * Generate a dense embedding vector using Gemini `gemini-embedding-001`.
 * Returns `null` if the API key is missing or Gemini fails, allowing
 * search to fall back gracefully to keyword retrieval.
 */
export async function generateEmbedding(text: string): Promise<number[] | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !text.trim()) return null;

  try {
    const client = new GoogleGenAI({ apiKey });
    const response = await Promise.race([
      client.models.embedContent({
        model: EMBEDDING_MODEL,
        contents: text.slice(0, 8000),
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Embedding timeout")), 15_000)
      ),
    ]);

    const values = response?.embeddings?.[0]?.values;
    if (Array.isArray(values) && values.length > 0) {
      return values as number[];
    }
    return null;
  } catch {
    return null;
  }
}
