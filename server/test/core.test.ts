// Unit tests for the deterministic core: grader, SM-2 scheduler, risk model,
// topic generator and the placement test engine. Run with `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeAnswer } from '../src/lib/grade.js';
import { applyReview, riskFor } from '../src/lib/scheduler.js';
import { generateFromMaterial } from '../src/lib/extract.js';
import {
  loadBank,
  scorePlacement,
  weakTopicsFor,
  weakenedStrength,
  isPlacementFlagActive,
  normalizeSubject,
  type BankQuestion,
} from '../src/lib/placement.js';

const DAY = 24 * 60 * 60 * 1000;

// ─── Grader ───────────────────────────────────────────────────────────────────

test('grader: empty answer scores ~0 and misses every concept', () => {
  const g = gradeAnswer('', ['atomicity', 'consistency', 'isolation', 'durability']);
  assert.ok(g.recallScore <= 5);
  assert.equal(g.rememberedConcepts.length, 0);
  assert.equal(g.missingConcepts.length, 4);
});

test('grader: full answer scores high and remembers every concept', () => {
  const g = gradeAnswer(
    'Atomicity means all or nothing, consistency keeps valid state, isolation separates concurrent transactions, durability persists commits.',
    ['atomicity', 'consistency', 'isolation', 'durability']
  );
  assert.ok(g.recallScore >= 90, `score was ${g.recallScore}`);
  assert.equal(g.missingConcepts.length, 0);
});

test('grader: partial answer lands in between and lists what is missing', () => {
  const g = gradeAnswer('Atomicity and durability.', ['atomicity', 'consistency', 'isolation', 'durability']);
  assert.ok(g.recallScore > 20 && g.recallScore < 80, `score was ${g.recallScore}`);
  assert.deepEqual([...g.missingConcepts].sort(), ['consistency', 'isolation']);
});

test('grader: stems match word forms (reliable ~ reliability)', () => {
  const g = gradeAnswer('TCP is reliable.', ['reliability']);
  assert.deepEqual(g.rememberedConcepts, ['reliability']);
});

// ─── Scheduler (SM-2) ─────────────────────────────────────────────────────────

const fresh = { memoryStrength: 50, confidence: 50, reviewCount: 0, easeFactor: 2.5, intervalDays: 0, lastReviewed: new Date() };

test('scheduler: intervals grow 1 -> 6 -> ~15 days on good recalls', () => {
  const now = new Date('2026-01-01T00:00:00Z');
  const r1 = applyReview(fresh, 95, now);
  assert.equal(r1.intervalDays, 1);
  const r2 = applyReview(r1, 95, now);
  assert.equal(r2.intervalDays, 6);
  const r3 = applyReview(r2, 95, now);
  assert.ok(r3.intervalDays >= 14, `interval was ${r3.intervalDays}`);
  assert.equal(r3.nextReview.getTime(), now.getTime() + r3.intervalDays * DAY);
});

test('scheduler: a failed recall resets the repetition to 1 day', () => {
  const strong = { ...fresh, reviewCount: 4, intervalDays: 30, easeFactor: 2.6 };
  const r = applyReview(strong, 20);
  assert.equal(r.reviewCount, 0);
  assert.equal(r.intervalDays, 1);
});

test('scheduler: ease factor never drops below 1.3', () => {
  let s = { ...fresh, easeFactor: 1.35 };
  for (let i = 0; i < 5; i++) s = { ...s, ...applyReview(s, 0) };
  assert.equal(s.easeFactor, 1.3);
});

test('scheduler: memory strength moves toward the score but is not jumpy', () => {
  const r = applyReview({ ...fresh, memoryStrength: 40 }, 100);
  assert.equal(r.memoryStrength, 76); // 0.4*40 + 0.6*100
});

// ─── Risk model ───────────────────────────────────────────────────────────────

const stateAt = (now: Date, strength: number, daysSince: number, interval: number, reviews = 2) => ({
  memoryStrength: strength,
  lastReviewed: new Date(now.getTime() - daysSince * DAY),
  nextReview: new Date(now.getTime() - (daysSince - interval) * DAY),
  intervalDays: interval,
  reviewCount: reviews,
});

test('risk: weak + overdue is high, strong + not due is low', () => {
  const now = new Date('2026-06-01T00:00:00Z');
  assert.equal(riskFor(stateAt(now, 30, 16, 6), now).riskLevel, 'high');
  assert.equal(riskFor(stateAt(now, 90, 2, 7, 5), now).riskLevel, 'low');
});

test('risk: a placement weakness raises risk and changes the advice', () => {
  const now = new Date('2026-06-01T00:00:00Z');
  const s = stateAt(now, 60, 6, 6);
  const base = riskFor(s, now);
  const flagged = riskFor(s, now, true);
  assert.ok(flagged.riskScore > base.riskScore, `${flagged.riskScore} <= ${base.riskScore}`);
  assert.match(flagged.recommendedAction, /mock test/);
});

test('risk: more days since review means more risk (monotonic)', () => {
  const now = new Date('2026-06-01T00:00:00Z');
  let prev = -1;
  for (const days of [0, 3, 6, 12, 30, 60]) {
    const r = riskFor(stateAt(now, 60, days, 6), now).riskScore;
    assert.ok(r >= prev, `risk fell from ${prev} to ${r} at ${days} days`);
    prev = r;
  }
});

// ─── Topic generator ──────────────────────────────────────────────────────────

test('extract: notes produce topics, each with at least one question', () => {
  const topics = generateFromMaterial(
    'Operating Systems',
    'CPU scheduling algorithms include FCFS, SJF and Round Robin. Deadlocks need mutual exclusion, hold and wait, no preemption and circular wait.',
    'Operating Systems'
  );
  assert.ok(topics.length >= 1);
  for (const t of topics) assert.ok(t.questions.length >= 1, `${t.name} has no questions`);
});

// ─── Placement engine ─────────────────────────────────────────────────────────

test('bank: every test has questions with a valid answer index and explanation', () => {
  const bank = loadBank();
  assert.equal(Object.keys(bank).length, 10);
  const ids = new Set<string>();
  for (const [testId, qs] of Object.entries(bank)) {
    assert.ok(qs.length >= 12, `${testId} has only ${qs.length} questions`);
    for (const q of qs) {
      assert.ok(!ids.has(q.id), `duplicate id ${q.id}`);
      ids.add(q.id);
      assert.equal(q.options.length, 4, q.id);
      assert.ok(q.answerIndex >= 0 && q.answerIndex < q.options.length, q.id);
      assert.ok(q.explanation.length > 10, q.id);
      assert.ok(q.keywords.length > 0, q.id);
    }
  }
});

const q = (id: string, subject: string, keywords: string[], answerIndex = 0): BankQuestion => ({
  id, subject, keywords, questionText: id, options: ['a', 'b', 'c', 'd'], answerIndex, explanation: 'because',
});

test('placement: scores, per-subject breakdown, and skipped/invalid answers count as wrong', () => {
  const qs = [q('1', 'DBMS', ['acid']), q('2', 'DBMS', ['sql']), q('3', 'OOP', ['singleton']), q('4', 'OOP', ['oop'])];
  const r = scorePlacement(qs, { '1': 0, '2': 3, '3': 0, '4': 9 });
  assert.equal(r.correct, 2);
  assert.equal(r.total, 4);
  assert.equal(r.score, 50);
  assert.deepEqual(r.perSubject, [
    { subject: 'DBMS', correct: 1, total: 2 },
    { subject: 'OOP', correct: 1, total: 2 },
  ]);
  assert.deepEqual(r.wrong.map((w) => w.id), ['2', '4']);
  assert.equal(r.review[3].selectedIndex, null); // out-of-range option is treated as skipped
});

const topics = [
  { id: 'sched', name: 'CPU Scheduling Algorithms', category: 'Operating Systems', keywords: ['FCFS', 'SJF', 'Round Robin', 'scheduling'] },
  { id: 'dead', name: 'Deadlock Prevention', category: 'Operating Systems', keywords: ['deadlock', 'circular wait'] },
  { id: 'acid', name: 'ACID Properties', category: 'DBMS', keywords: ['atomicity', 'transaction'] },
];

test('placement: wrong answers map to the matching topic by keyword', () => {
  const weak = weakTopicsFor([q('x', 'Operating Systems', ['round robin'])], topics);
  assert.deepEqual([...weak.entries()], [['sched', 1]]);
});

test('placement: no keyword match falls back to every topic in that subject', () => {
  const weak = weakTopicsFor([q('x', 'OS', ['paging'])], topics);
  assert.deepEqual([...weak.keys()].sort(), ['dead', 'sched']);
});

test('placement: subjects with no matching notes flag nothing', () => {
  assert.equal(weakTopicsFor([q('x', 'Aptitude', ['ratio'])], topics).size, 0);
});

test('placement: repeated misses on one topic are counted', () => {
  const weak = weakTopicsFor([q('a', 'DBMS', ['atomicity']), q('b', 'DBMS', ['transaction'])], topics);
  assert.equal(weak.get('acid'), 2);
});

test('placement: weakening is capped and never drops below 5', () => {
  assert.equal(weakenedStrength(80, 1), 70);
  assert.equal(weakenedStrength(80, 9), 50); // capped at -30
  assert.equal(weakenedStrength(12, 3), 5);
});

test('placement: flags expire after 14 days', () => {
  const now = new Date('2026-06-15T00:00:00Z');
  assert.equal(isPlacementFlagActive(new Date('2026-06-10T00:00:00Z'), now), true);
  assert.equal(isPlacementFlagActive(new Date('2026-05-01T00:00:00Z'), now), false);
  assert.equal(isPlacementFlagActive(null, now), false);
});

test('placement: subject aliases normalize', () => {
  assert.equal(normalizeSubject('OS'), 'operating systems');
  assert.equal(normalizeSubject('CN'), 'computer networks');
  assert.equal(normalizeSubject('DBMS'), 'dbms');
});
