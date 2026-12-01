/**
 * Phase 9 Unit Tests — Chunking, Cosine Similarity, Keyword Guard & Gemini Embedding
 */

import test from "node:test";
import assert from "node:assert/strict";
import { chunkText, cosineSimilarity } from "../services/embeddingService";
import { computeKeywordScore } from "../services/semanticSearchService";

test("Chunking splits long text with configurable overlap and preserves page metadata", () => {
  const longText = [
    "Page 1\nPMKVY Overview: Short-term skill training aligned to NSQF levels.",
    "A".repeat(450),
    "Page 2\nQualification Criteria: Candidates must meet minimum education requirements.",
    "B".repeat(450),
  ].join("\n");

  const chunks = chunkText(longText, { chunkSize: 350, overlap: 60 });
  assert.ok(chunks.length >= 3);
  assert.equal(chunks[0].chunkIndex, 0);
  assert.equal(chunks[0].pageNumber, 1);
  assert.ok(chunks.some((c) => c.pageNumber === 2));
});

test("Cosine similarity computes exact similarity for identical and orthogonal vectors", () => {
  assert.equal(Math.round(cosineSimilarity([1, 0, 0], [1, 0, 0]) * 100), 100);
  assert.equal(cosineSimilarity([1, 0, 0], [0, 1, 0]), 0);
  assert.equal(cosineSimilarity([], [1, 2]), 0);
});

test("Keyword scoring keeps Java and JavaScript strictly distinct", () => {
  const javaScoreOnJava = computeKeywordScore("Java", "Spring Boot Java backend developer", "Java Developer");
  const javaScoreOnJs = computeKeywordScore("Java", "Frontend React JavaScript developer", "JavaScript Developer");
  assert.ok(javaScoreOnJava > 0.5);
  assert.equal(javaScoreOnJs, 0);
});
