import { Router } from 'express';
import { prisma } from '../prisma.js';
import { requireAuth, type AuthedRequest } from '../auth.js';
import { toPlacementTest, toPlacementAttempt, toInterviewQuestion } from '../lib/serialize.js';
import { loadBank, scorePlacement, weakTopicsFor, weakenedStrength, type AnswerMap } from '../lib/placement.js';

export const placementRouter = Router();
export const interviewRouter = Router();

placementRouter.use(requireAuth);
interviewRouter.use(requireAuth);

const questionCountFor = (testId: string, fallback: number) => loadBank()[testId]?.length ?? fallback;

// Per-user status / best score / last attempted, derived from attempts.
async function testsWithProgress(userId: string, where: { id?: string } = {}) {
  const tests = await prisma.placementTest.findMany({ where, orderBy: { order: 'asc' } });
  const attempts = await prisma.placementAttempt.findMany({
    where: { userId, testId: { in: tests.map((t) => t.id) } },
    orderBy: { createdAt: 'desc' },
  });
  return tests.map((t) => {
    const mine = attempts.filter((a) => a.testId === t.id);
    return toPlacementTest(
      { ...t, questionCount: questionCountFor(t.id, t.questionCount) },
      mine.length > 0
        ? { bestScore: Math.max(...mine.map((a) => a.score)), lastAttempted: mine[0].createdAt, attemptCount: mine.length }
        : undefined
    );
  });
}

placementRouter.get('/tests', async (req: AuthedRequest, res) => {
  res.json(await testsWithProgress(req.userId!));
});

placementRouter.get('/tests/:id', async (req: AuthedRequest, res) => {
  const [t] = await testsWithProgress(req.userId!, { id: req.params.id });
  if (!t) return res.status(404).json({ message: 'Test not found' });
  res.json(t);
});

// Questions for taking a test — the correct answers are NOT sent.
placementRouter.get('/tests/:id/questions', async (req, res) => {
  const test = await prisma.placementTest.findUnique({ where: { id: req.params.id } });
  if (!test) return res.status(404).json({ message: 'Test not found' });
  const questions = loadBank()[test.id] ?? [];
  res.json(questions.map((q) => ({ id: q.id, subject: q.subject, questionText: q.questionText, options: q.options })));
});

// Score a submitted test, store the attempt, and push weak topics into revision:
// each topic linked to a wrong answer loses memory strength, becomes due now,
// and is flagged so it sorts first in today's revision and the forgetting radar.
placementRouter.post('/tests/:id/submit', async (req: AuthedRequest, res) => {
  const test = await prisma.placementTest.findUnique({ where: { id: req.params.id } });
  if (!test) return res.status(404).json({ message: 'Test not found' });

  const questions = loadBank()[test.id] ?? [];
  if (questions.length === 0) return res.status(400).json({ message: 'This test has no questions yet' });

  const { answers, durationSeconds } = req.body ?? {};
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    return res.status(400).json({ message: 'answers must be an object of questionId -> option index' });
  }

  const result = scorePlacement(questions, answers as AnswerMap);

  const topicRows = await prisma.topic.findMany({ where: { userId: req.userId } });
  const topics = topicRows.map((t) => ({
    id: t.id,
    name: t.name,
    category: t.category,
    keywords: JSON.parse(t.keywords || '[]') as string[],
  }));
  const weak = weakTopicsFor(result.wrong, topics);

  const now = new Date();
  for (const [topicId, wrongCount] of weak) {
    const mem = await prisma.memoryState.findFirst({ where: { userId: req.userId, topicId } });
    if (mem) {
      await prisma.memoryState.update({
        where: { id: mem.id },
        data: { memoryStrength: weakenedStrength(mem.memoryStrength, wrongCount), nextReview: now, placementFlaggedAt: now },
      });
    } else {
      await prisma.memoryState.create({
        data: {
          userId: req.userId!,
          topicId,
          memoryStrength: weakenedStrength(50, wrongCount),
          nextReview: now,
          placementFlaggedAt: now,
        },
      });
    }
  }

  const attempt = await prisma.placementAttempt.create({
    data: {
      userId: req.userId!,
      testId: test.id,
      score: result.score,
      correct: result.correct,
      total: result.total,
      answers: JSON.stringify(answers),
      weakTopicIds: JSON.stringify([...weak.keys()]),
      durationSeconds: typeof durationSeconds === 'number' ? Math.max(0, Math.round(durationSeconds)) : null,
    },
  });

  const weakTopics = topics
    .filter((t) => weak.has(t.id))
    .map((t) => ({ id: t.id, name: t.name, category: t.category, wrongCount: weak.get(t.id)! }))
    .sort((a, b) => b.wrongCount - a.wrongCount);

  res.status(201).json({
    attempt: toPlacementAttempt(attempt),
    score: result.score,
    correct: result.correct,
    total: result.total,
    perSubject: result.perSubject,
    review: result.review,
    weakTopics,
  });
});

placementRouter.get('/attempts', async (req: AuthedRequest, res) => {
  const attempts = await prisma.placementAttempt.findMany({
    where: { userId: req.userId },
    orderBy: { createdAt: 'desc' },
  });
  res.json(attempts.map(toPlacementAttempt));
});

interviewRouter.get('/questions', async (_req, res) => {
  const questions = await prisma.interviewQuestion.findMany({ orderBy: { order: 'asc' } });
  res.json(questions.map(toInterviewQuestion));
});
