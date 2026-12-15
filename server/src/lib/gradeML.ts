// Classical NLP answer grader (no LLM). Used whenever Gemini is not available.
// Score = 65% concept coverage + 35% semantic similarity, where:
//  - concept coverage: share of the question's key concepts found in the answer,
//    matched on stemmed terms (so "reliably" counts for "reliability");
//  - semantic similarity: cosine similarity between the TF-IDF vectors of the
//    answer and the model answer, which rewards correct paraphrases that use
//    the right vocabulary even when they miss the exact concept words.
import { terms } from './nlp/text.js';
import { modelWith, cosine } from './nlp/tfidf.js';
import { feedbackFor, type GradeResult } from './grade.js';

const COVERAGE_WEIGHT = 0.65;
// A cosine of 0.55+ against the model answer already reads as a full match for
// a short free-text answer, so similarity is scaled up to that point.
const FULL_SIMILARITY = 0.55;

export interface ClassicalGrade extends GradeResult {
  coverage: number; // 0-1
  similarity: number; // 0-1 (raw cosine)
}

function conceptCovered(concept: string, answerTerms: Set<string>, answerLower: string): boolean {
  const key = concept.toLowerCase().trim();
  if (!key) return false;
  // Short symbolic concepts ("o(log n)", "syn-ack", "3nf") match as text.
  if (key.length <= 8 && answerLower.includes(key)) return true;
  const parts = terms(key);
  if (parts.length === 0) return answerLower.includes(key);
  const hits = parts.filter((p) => answerTerms.has(p)).length;
  return hits >= Math.ceil(parts.length / 2);
}

export function gradeClassical(userAnswer: string, expectedAnswer: string, concepts: string[]): ClassicalGrade {
  const answer = (userAnswer || '').trim();
  const answerLower = answer.toLowerCase();
  const answerTerms = new Set(terms(answer));

  const remembered: string[] = [];
  const missing: string[] = [];
  for (const c of concepts) (conceptCovered(c, answerTerms, answerLower) ? remembered : missing).push(c);
  const coverage = concepts.length ? remembered.length / concepts.length : 0;

  const reference = `${expectedAnswer} ${concepts.join(' ')}`;
  const model = modelWith([reference, answer]);
  const similarity = answer ? cosine(model.vector(answer), model.vector(reference)) : 0;
  const simScore = Math.min(1, similarity / FULL_SIMILARITY);

  let score = concepts.length
    ? COVERAGE_WEIGHT * coverage + (1 - COVERAGE_WEIGHT) * simScore
    : simScore;
  score = Math.round(score * 100);

  // Empty or one-word answers cannot show recall.
  if (answerTerms.size <= 1) score = Math.min(score, 10);
  score = Math.max(0, Math.min(100, score));

  return {
    recallScore: score,
    rememberedConcepts: remembered,
    missingConcepts: missing,
    feedback: feedbackFor(score, missing),
    coverage,
    similarity: Number(similarity.toFixed(3)),
  };
}
