// Subject (taxonomy) mapping: which CS subject a piece of text belongs to,
// by cosine similarity between its TF-IDF vector and each subject profile.
import { referenceModel, cosine, type Vector } from './tfidf.js';
import { SUBJECT_PROFILES } from './subjects-data.js';

export interface SubjectMatch {
  subject: string | null; // null when nothing is a confident match
  confidence: number; // cosine similarity of the best subject (0-1)
  scores: { subject: string; similarity: number }[];
}

// Below this the text is not clearly about any one subject.
export const MIN_SUBJECT_SIMILARITY = 0.08;
// The best subject must also beat the runner-up by this factor.
const MIN_MARGIN = 1.2;

let centroids: { subject: string; vector: Vector }[] | null = null;

function subjectCentroids() {
  if (!centroids) {
    const model = referenceModel();
    centroids = SUBJECT_PROFILES.map((p) => ({ subject: p.subject, vector: model.vector(p.text) }));
  }
  return centroids;
}

export function classifySubject(text: string): SubjectMatch {
  const v = referenceModel().vector(text);
  const scores = subjectCentroids()
    .map((c) => ({ subject: c.subject, similarity: Number(cosine(v, c.vector).toFixed(4)) }))
    .sort((a, b) => b.similarity - a.similarity);
  const [best, second] = scores;
  const confident =
    best.similarity >= MIN_SUBJECT_SIMILARITY && (!second || best.similarity >= second.similarity * MIN_MARGIN);
  return { subject: confident ? best.subject : null, confidence: best.similarity, scores };
}

// Material categories that are not a placement subject, so topics extracted
// from them get mapped onto one when the match is confident.
const GENERIC = new Set(['', 'other', 'uncategorized', 'general', 'java', 'python', 'mathematics']);

export function isGenericCategory(category: string | null | undefined): boolean {
  return GENERIC.has((category ?? '').trim().toLowerCase());
}
