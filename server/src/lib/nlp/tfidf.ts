// TF-IDF vectors and cosine similarity.
// IDF is learned from a document collection: by default the built-in CS
// reference corpus (one document per subject profile), optionally extended with
// extra documents such as the sentences of the note being processed.
import { terms } from './text.js';
import { SUBJECT_PROFILES } from './subjects-data.js';

export type Vector = Map<string, number>;

export class TfIdf {
  private df = new Map<string, number>();
  private n: number;

  constructor(documents: string[]) {
    this.n = documents.length;
    for (const doc of documents) {
      for (const t of new Set(terms(doc))) this.df.set(t, (this.df.get(t) ?? 0) + 1);
    }
  }

  // Smoothed IDF: rare terms weigh more; unseen terms get the maximum weight.
  idf(term: string): number {
    return Math.log((this.n + 1) / ((this.df.get(term) ?? 0) + 1)) + 1;
  }

  // Sublinear TF (1 + log count) x IDF over stemmed terms.
  vector(text: string): Vector {
    const counts = new Map<string, number>();
    for (const t of terms(text)) counts.set(t, (counts.get(t) ?? 0) + 1);
    const v: Vector = new Map();
    for (const [t, c] of counts) v.set(t, (1 + Math.log(c)) * this.idf(t));
    return v;
  }
}

export function cosine(a: Vector, b: Vector): number {
  if (a.size === 0 || b.size === 0) return 0;
  let dot = 0;
  for (const [t, w] of a) {
    const o = b.get(t);
    if (o) dot += w * o;
  }
  const norm = (v: Vector) => Math.sqrt([...v.values()].reduce((s, w) => s + w * w, 0));
  return dot / (norm(a) * norm(b));
}

// Shared model over the reference corpus.
let reference: TfIdf | null = null;
export function referenceModel(): TfIdf {
  if (!reference) reference = new TfIdf(SUBJECT_PROFILES.map((p) => p.text));
  return reference;
}

// A model whose IDF also knows about extra documents (e.g. a note's sentences).
export function modelWith(extraDocs: string[]): TfIdf {
  return new TfIdf([...SUBJECT_PROFILES.map((p) => p.text), ...extraDocs]);
}
