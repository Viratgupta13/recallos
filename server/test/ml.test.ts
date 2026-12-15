// Tests for the classical NLP/ML layer: stemmer, TF-IDF, subject mapping,
// classical grader and the logistic-regression risk model.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stem, terms } from '../src/lib/nlp/text.js';
import { TfIdf, cosine } from '../src/lib/nlp/tfidf.js';
import { classifySubject, isGenericCategory } from '../src/lib/nlp/subjects.js';
import { gradeClassical } from '../src/lib/gradeML.js';
import { gradeAnswer } from '../src/lib/grade.js';
import { generateFromMaterial } from '../src/lib/extract.js';
import { simulateReviews, train, evaluate, riskModel, FEATURE_NAMES } from '../src/lib/riskModel.js';

// ─── Stemmer ──────────────────────────────────────────────────────────────────

test('stemmer: word forms collapse to one term', () => {
  const same = [
    ['schedule', 'scheduling', 'scheduler', 'scheduled'],
    ['reliable', 'reliability', 'reliably'],
    ['encapsulation', 'encapsulate', 'encapsulated'],
    ['polymorphism', 'polymorphic'],
    ['consistency', 'consistent'],
    ['normalization', 'normalize'],
    ['queries', 'query'],
    ['running', 'run'],
  ];
  for (const group of same) {
    const stems = new Set(group.map(stem));
    assert.equal(stems.size, 1, `${group.join('/')} -> ${[...stems].join(', ')}`);
  }
});

test('stemmer: keeps words that only look plural, and opposites apart', () => {
  assert.equal(stem('class'), 'class');
  assert.equal(stem('status'), 'status');
  assert.notEqual(stem('connectionless'), stem('connection'));
});

test('terms: drops stop words and short noise', () => {
  assert.deepEqual(terms('The TCP is a reliable protocol'), ['tcp', 'reli', 'protocol']);
});

// ─── TF-IDF + cosine ─────────────────────────────────────────────────────────

test('tf-idf: rare terms weigh more than common ones', () => {
  const m = new TfIdf(['tcp udp network', 'tcp handshake', 'tcp port', 'deadlock mutex']);
  assert.ok(m.idf('deadlock') > m.idf('tcp'));
});

test('cosine: identical text is 1, unrelated text is 0', () => {
  const m = new TfIdf(['tcp udp', 'deadlock mutex']);
  assert.equal(Number(cosine(m.vector('tcp udp'), m.vector('tcp udp')).toFixed(6)), 1);
  assert.equal(cosine(m.vector('tcp udp'), m.vector('deadlock mutex')), 0);
});

// ─── Subject mapping ─────────────────────────────────────────────────────────

test('subjects: notes map onto the right CS subject', () => {
  const cases: [string, string][] = [
    ['TCP three way handshake uses SYN and ACK to set up a connection', 'Computer Networks'],
    ['3NF removes transitive dependency; normalization reduces redundancy', 'DBMS'],
    ['Round robin gives each process a time quantum; context switch saves the PCB', 'Operating Systems'],
    ['Singleton uses a private constructor; inheritance and polymorphism', 'OOP'],
    ['Dijkstra finds shortest paths using a priority queue; BFS uses a queue', 'DSA'],
    ['useEffect runs side effects after render; useState holds component state', 'React'],
  ];
  for (const [text, subject] of cases) assert.equal(classifySubject(text).subject, subject, text);
});

test('subjects: off-topic text is not forced into a subject', () => {
  assert.equal(classifySubject('My favourite food is pizza and I like cricket').subject, null);
});

test('subjects: only generic categories get remapped', () => {
  assert.equal(isGenericCategory('Other'), true);
  assert.equal(isGenericCategory('DBMS'), false);
});

// ─── Classical grader ────────────────────────────────────────────────────────

const expected =
  'TCP is connection-oriented, reliable, ordered, slower. UDP is connectionless, unreliable, faster. TCP for file transfer, email, HTTP. UDP for video streaming, DNS, gaming.';
const concepts = ['connection-oriented', 'reliability', 'ordering', 'flow control', 'use cases'];

test('classical grader: ranks full > paraphrase > one word > off-topic', () => {
  const full = gradeClassical('TCP is connection oriented with flow control, reliable ordered delivery; UDP is connectionless and fast. Use cases: HTTP for TCP, DNS for UDP.', expected, concepts);
  const para = gradeClassical('TCP sets up a connection first and makes sure data arrives reliably and in order; UDP just fires packets without that so it is quicker, good for video calls and gaming.', expected, concepts);
  const word = gradeClassical('TCP', expected, concepts);
  const off = gradeClassical('Pizza is a tasty food from Italy.', expected, concepts);
  assert.ok(full.recallScore >= 90, `full ${full.recallScore}`);
  assert.ok(para.recallScore >= 50 && para.recallScore < full.recallScore, `para ${para.recallScore}`);
  assert.ok(word.recallScore <= 10, `word ${word.recallScore}`);
  assert.equal(off.recallScore, 0);
});

test('classical grader: a paraphrase with none of the concept words still earns partial credit', () => {
  const exp = 'Atomicity: a transaction is all or nothing; if any part fails the whole transaction is rolled back.';
  const answer = 'Either the whole transaction happens or none of it does, and a failure rolls everything back.';
  const ml = gradeClassical(answer, exp, ['atomicity']);
  const kw = gradeAnswer(answer, ['atomicity']);
  assert.equal(kw.recallScore, 0);
  assert.ok(ml.recallScore >= 15 && ml.recallScore < 60, `ml ${ml.recallScore}`);
  assert.deepEqual(ml.missingConcepts, ['atomicity']); // still tells the student the term they missed
});

// ─── TF-IDF topic extraction ─────────────────────────────────────────────────

test('extraction: TF-IDF picks subject terms, not filler words', () => {
  const topics = generateFromMaterial(
    'OS notes',
    'Round Robin scheduling gives every process a time quantum. Round Robin is preemptive. A context switch saves the process control block. Deadlock needs circular wait and hold and wait.',
    'Operating Systems'
  );
  const names = topics.map((t) => t.name.toLowerCase()).join(' | ');
  assert.match(names, /round robin|deadlock|context switch/);
});

// ─── Logistic-regression risk model ──────────────────────────────────────────

test('risk model: beats chance clearly on held-out simulated reviews', () => {
  const ev = evaluate(riskModel(), simulateReviews(1500, 99));
  assert.ok(ev.accuracy > 0.75, `accuracy ${ev.accuracy}`);
  assert.ok(ev.auc > 0.8, `auc ${ev.auc}`);
});

test('risk model: learned weights point the right way', () => {
  const w = riskModel().weights;
  const byName = Object.fromEntries(FEATURE_NAMES.map((n, i) => [n, w[i]]));
  assert.ok(byName.memoryStrength < 0, 'stronger memory should lower risk');
  assert.ok(byName['log(1 + daysSinceReview)'] > 0, 'more time should raise risk');
  assert.ok(byName.placementWeak > 0, 'a mock-test weakness should raise risk');
});

test('risk model: training is deterministic', () => {
  const a = train(simulateReviews(500, 1), 100);
  const b = train(simulateReviews(500, 1), 100);
  assert.deepEqual(a.weights, b.weights);
});
