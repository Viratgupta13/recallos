import type {
  PlacementTest,
  PlacementQuestion,
  PlacementResult,
  PlacementReviewItem,
  InterviewQuestion,
} from '@/types';
import { mockPlacementTests, mockInterviewQuestions, mockTopics } from '@/data/mockData';
import bank from '../../shared/placement-bank.json';
import { api } from './api';

const USE_MOCK = !import.meta.env.VITE_API_BASE_URL;
const delay = (ms = 400) => new Promise(resolve => setTimeout(resolve, ms));

type BankQuestion = PlacementQuestion & { keywords: string[]; answerIndex: number; explanation: string };
const BANK = bank as Record<string, BankQuestion[]>;

// questionId -> chosen option index (null = skipped)
export type PlacementAnswers = Record<string, number | null>;

const SUBJECT_ALIASES: Record<string, string> = { os: 'operating systems', cn: 'computer networks' };
const normSubject = (s: string) => SUBJECT_ALIASES[s.toLowerCase()] ?? s.toLowerCase();

// Mock mode only: grade in the browser with the same bank the server uses.
function gradeLocally(testId: string, answers: PlacementAnswers): PlacementResult {
  const questions = BANK[testId] ?? [];
  const review: PlacementReviewItem[] = questions.map(q => {
    const selected = answers[q.id] ?? null;
    return {
      questionId: q.id, questionText: q.questionText, options: q.options, selectedIndex: selected,
      correctIndex: q.answerIndex, isCorrect: selected === q.answerIndex, explanation: q.explanation, subject: q.subject,
    };
  });
  const correct = review.filter(r => r.isCorrect).length;
  const subjects = [...new Set(questions.map(q => q.subject))];
  const perSubject = subjects.map(subject => {
    const rows = review.filter(r => r.subject === subject);
    return { subject, correct: rows.filter(r => r.isCorrect).length, total: rows.length };
  });
  const wrongSubjects = new Set(review.filter(r => !r.isCorrect).map(r => normSubject(r.subject)));
  const weakTopics = mockTopics
    .filter(t => wrongSubjects.has(normSubject(t.category)))
    .map(t => ({ id: t.id, name: t.name, category: t.category, wrongCount: 1 }));
  return {
    score: questions.length ? Math.round((correct / questions.length) * 100) : 0,
    correct, total: questions.length, perSubject, review, weakTopics,
  };
}

export const placementService = {
  async getTests(): Promise<PlacementTest[]> {
    if (USE_MOCK) { await delay(); return mockPlacementTests; }
    return api.get<PlacementTest[]>('/placement/tests');
  },

  async getTestById(id: string): Promise<PlacementTest> {
    if (USE_MOCK) {
      await delay(300);
      const t = mockPlacementTests.find(t => t.id === id);
      if (!t) throw new Error('Test not found');
      return t;
    }
    return api.get<PlacementTest>(`/placement/tests/${id}`);
  },

  async getQuestions(testId: string): Promise<PlacementQuestion[]> {
    if (USE_MOCK) {
      await delay(300);
      return (BANK[testId] ?? []).map(({ id, subject, questionText, options }) => ({ id, subject, questionText, options }));
    }
    return api.get<PlacementQuestion[]>(`/placement/tests/${testId}/questions`);
  },

  async submit(testId: string, answers: PlacementAnswers, durationSeconds: number): Promise<PlacementResult> {
    if (USE_MOCK) { await delay(500); return gradeLocally(testId, answers); }
    return api.post<PlacementResult>(`/placement/tests/${testId}/submit`, { answers, durationSeconds });
  },
};

export const interviewService = {
  async getQuestions(): Promise<InterviewQuestion[]> {
    if (USE_MOCK) { await delay(); return mockInterviewQuestions; }
    return api.get<InterviewQuestion[]>('/interview/questions');
  },
};
