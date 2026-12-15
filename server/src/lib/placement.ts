// Placement (mock) test engine: question bank, scoring, and mapping wrong
// answers onto the student's own topics so weak areas jump the revision queue.
// Pure functions only — routes do the database work.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface BankQuestion {
  id: string;
  subject: string;
  keywords: string[];
  questionText: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export type Bank = Record<string, BankQuestion[]>;

let cached: Bank | null = null;

// The bank lives in /shared so the frontend's mock mode can use the same file.
export function loadBank(): Bank {
  if (!cached) {
    const url = new URL('../../../shared/placement-bank.json', import.meta.url);
    cached = JSON.parse(readFileSync(fileURLToPath(url), 'utf8')) as Bank;
  }
  return cached;
}

// Answers as sent by the client: questionId -> chosen option index (or null).
export type AnswerMap = Record<string, number | null | undefined>;

export interface SubjectResult {
  subject: string;
  correct: number;
  total: number;
}

export interface ReviewItem {
  questionId: string;
  questionText: string;
  options: string[];
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
  subject: string;
}

export interface ScoreResult {
  correct: number;
  total: number;
  score: number; // 0-100
  perSubject: SubjectResult[];
  review: ReviewItem[];
  wrong: BankQuestion[];
}

export function scorePlacement(questions: BankQuestion[], answers: AnswerMap): ScoreResult {
  const bySubject = new Map<string, SubjectResult>();
  const review: ReviewItem[] = [];
  const wrong: BankQuestion[] = [];
  let correct = 0;

  for (const q of questions) {
    const raw = answers[q.id];
    const selected = typeof raw === 'number' && raw >= 0 && raw < q.options.length ? raw : null;
    const isCorrect = selected === q.answerIndex;
    if (isCorrect) correct += 1;
    else wrong.push(q);

    const s = bySubject.get(q.subject) ?? { subject: q.subject, correct: 0, total: 0 };
    s.total += 1;
    if (isCorrect) s.correct += 1;
    bySubject.set(q.subject, s);

    review.push({
      questionId: q.id,
      questionText: q.questionText,
      options: q.options,
      selectedIndex: selected,
      correctIndex: q.answerIndex,
      isCorrect,
      explanation: q.explanation,
      subject: q.subject,
    });
  }

  const total = questions.length;
  return {
    correct,
    total,
    score: total === 0 ? 0 : Math.round((correct / total) * 100),
    perSubject: [...bySubject.values()],
    review,
    wrong,
  };
}

// Short subject codes used in test metadata / notes -> topic categories.
const SUBJECT_ALIASES: Record<string, string> = {
  os: 'operating systems',
  cn: 'computer networks',
  networks: 'computer networks',
  dbms: 'dbms',
  sql: 'dbms',
  oop: 'oop',
  dsa: 'dsa',
};

export const normalizeSubject = (s: string): string => {
  const k = s.trim().toLowerCase();
  return SUBJECT_ALIASES[k] ?? k;
};

export interface TopicLike {
  id: string;
  name: string;
  category: string;
  keywords: string[];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9()+]+/g, ' ').trim();

function keywordHit(topic: TopicLike, keywords: string[]): boolean {
  const haystack = [topic.name, ...topic.keywords].map(norm);
  return keywords.some((kw) => {
    const k = norm(kw);
    if (!k) return false;
    return haystack.some((h) => h === k || h.includes(k) || (h.length > 2 && k.includes(h)));
  });
}

// For each wrongly answered question, find the student's topics it points at:
// topics in the same subject whose name/keywords match the question's keywords;
// if none match, every topic in that subject (the weakness is subject-wide).
// Returns topicId -> number of wrong questions pointing at it.
export function weakTopicsFor(wrong: BankQuestion[], topics: TopicLike[]): Map<string, number> {
  const hits = new Map<string, number>();
  for (const q of wrong) {
    const subject = normalizeSubject(q.subject);
    const inSubject = topics.filter((t) => normalizeSubject(t.category) === subject);
    if (inSubject.length === 0) continue;
    const matched = inSubject.filter((t) => keywordHit(t, q.keywords));
    for (const t of matched.length > 0 ? matched : inSubject) {
      hits.set(t.id, (hits.get(t.id) ?? 0) + 1);
    }
  }
  return hits;
}

// How much a weak test result knocks down a topic's memory strength.
export function weakenedStrength(current: number, wrongCount: number): number {
  const drop = Math.min(30, 10 * wrongCount);
  return Math.max(5, Math.round(current - drop));
}

export const PLACEMENT_FLAG_DAYS = 14;

export function isPlacementFlagActive(flaggedAt: Date | null | undefined, now = new Date()): boolean {
  if (!flaggedAt) return false;
  return now.getTime() - new Date(flaggedAt).getTime() < PLACEMENT_FLAG_DAYS * 24 * 60 * 60 * 1000;
}
