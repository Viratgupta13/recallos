import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, XCircle, Clock, Send, RotateCcw, Target } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorState } from '@/components/ui/ErrorState';
import { CardSkeleton } from '@/components/ui/LoadingSkeleton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { MemoryRing } from '@/components/ui/MemoryRing';
import { placementService, type PlacementAnswers } from '@/services/placementService';
import { useAsyncData } from '@/lib/useAsyncData';
import type { PlacementResult } from '@/types';

const formatClock = (seconds: number) => {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export default function PlacementTestPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  const fetchTest = useCallback(
    () => Promise.all([placementService.getTestById(id), placementService.getQuestions(id)]),
    [id]
  );
  const { data, loading, error, reload } = useAsyncData(fetchTest, 'Failed to load this test.');
  const test = data?.[0];
  const questions = data?.[1] ?? [];

  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<PlacementAnswers>({});
  const [result, setResult] = useState<PlacementResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);

  // Refs so the timer callback always sees the latest answers / state.
  const answersRef = useRef<PlacementAnswers>({});
  const startedAtRef = useRef<number | null>(null);
  const doneRef = useRef(false);

  const submit = useCallback(async () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setSubmitting(true);
    setSubmitError('');
    const elapsed = startedAtRef.current ? Math.round((Date.now() - startedAtRef.current) / 1000) : 0;
    try {
      setResult(await placementService.submit(id, answersRef.current, elapsed));
    } catch {
      doneRef.current = false;
      setSubmitError('Could not submit the test. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [id]);

  // Countdown; submits automatically when time runs out.
  useEffect(() => {
    if (!test || result) return;
    if (startedAtRef.current === null) startedAtRef.current = Date.now();
    const limit = test.duration * 60;
    const tick = () => {
      const left = limit - Math.floor((Date.now() - (startedAtRef.current ?? Date.now())) / 1000);
      setRemaining(left);
      if (left <= 0) void submit();
    };
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [test, result, submit]);

  const choose = (questionId: string, option: number) => {
    const next = { ...answersRef.current, [questionId]: option };
    answersRef.current = next;
    setAnswers(next);
  };

  const retake = () => {
    answersRef.current = {};
    startedAtRef.current = null;
    doneRef.current = false;
    setAnswers({});
    setCurrent(0);
    setResult(null);
    setRemaining(null);
  };

  if (error) return <AppShell title="Placement Test"><ErrorState message={error} onRetry={reload} /></AppShell>;

  if (loading || !test) {
    return (
      <AppShell title="Placement Test" breadcrumb="Placement">
        <CardSkeleton />
      </AppShell>
    );
  }

  if (questions.length === 0) {
    return (
      <AppShell title={test.title} breadcrumb="Placement">
        <div className="card" style={{ padding: 24 }}>
          <p style={{ marginBottom: 16 }}>This test has no questions yet.</p>
          <Link to="/placement" className="btn btn-secondary btn-sm">Back to tests</Link>
        </div>
      </AppShell>
    );
  }

  if (result) return <ResultView title={test.title} result={result} onRetake={retake} onRevise={() => navigate('/revision')} />;

  const q = questions[current];
  const answeredCount = questions.filter(x => answers[x.id] !== undefined && answers[x.id] !== null).length;
  const lowTime = remaining !== null && remaining <= 60;

  return (
    <AppShell title={test.title} breadcrumb="Placement">
      <div style={{ maxWidth: 760 }}>
        {/* Header: progress + timer */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 800 }}>{test.title}</h1>
            <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
              Question {current + 1} of {questions.length} · {answeredCount} answered
            </p>
          </div>
          <div
            id="placement-timer"
            style={{
              display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontVariantNumeric: 'tabular-nums',
              color: lowTime ? 'var(--color-danger)' : 'var(--color-text)',
              background: lowTime ? 'var(--color-danger-soft)' : 'var(--color-surface-alt)',
              padding: '6px 12px', borderRadius: 'var(--radius-full)',
            }}
          >
            <Clock size={15} /> {remaining === null ? formatClock(test.duration * 60) : formatClock(remaining)}
          </div>
        </div>
        <ProgressBar value={Math.round(((current + 1) / questions.length) * 100)} color="var(--color-primary)" height={5} />

        {/* Question */}
        <div className="card animate-fade-in" key={q.id} style={{ padding: 22, marginTop: 18 }}>
          <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--color-primary)', background: 'var(--color-primary-soft)', padding: '2px 8px', borderRadius: 'var(--radius-full)' }}>
            {q.subject}
          </span>
          <h2 style={{ fontSize: '1rem', fontWeight: 600, margin: '12px 0 16px', lineHeight: 1.5 }}>{q.questionText}</h2>
          <div role="radiogroup" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {q.options.map((opt, i) => {
              const selected = answers[q.id] === i;
              return (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => choose(q.id, i)}
                  style={{
                    textAlign: 'left', padding: '12px 14px', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                    border: `1.5px solid ${selected ? 'var(--color-primary)' : 'var(--color-border)'}`,
                    background: selected ? 'var(--color-primary-soft)' : 'var(--color-surface)',
                    color: 'var(--color-text)', fontSize: '0.875rem', display: 'flex', gap: 10, alignItems: 'center',
                  }}
                >
                  <span style={{ fontWeight: 700, color: selected ? 'var(--color-primary)' : 'var(--color-text-muted)' }}>
                    {String.fromCharCode(65 + i)}.
                  </span>
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {/* Navigator */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '16px 0' }} aria-label="Jump to question">
          {questions.map((x, i) => {
            const done = answers[x.id] !== undefined && answers[x.id] !== null;
            return (
              <button
                key={x.id}
                type="button"
                onClick={() => setCurrent(i)}
                aria-label={`Question ${i + 1}${done ? ', answered' : ''}`}
                style={{
                  width: 32, height: 32, borderRadius: 'var(--radius-md)', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer',
                  border: `1.5px solid ${i === current ? 'var(--color-primary)' : 'var(--color-border)'}`,
                  background: done ? 'var(--color-primary)' : 'var(--color-surface)',
                  color: done ? 'white' : 'var(--color-text)',
                }}
              >
                {i + 1}
              </button>
            );
          })}
        </div>

        {submitError && <p style={{ color: 'var(--color-danger)', fontSize: '0.85rem', marginBottom: 12 }}>{submitError}</p>}

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
          <button className="btn btn-secondary" onClick={() => setCurrent(c => Math.max(0, c - 1))} disabled={current === 0}>
            <ArrowLeft size={16} /> Previous
          </button>
          {current < questions.length - 1 ? (
            <button className="btn btn-primary" onClick={() => setCurrent(c => c + 1)}>
              Next <ArrowRight size={16} />
            </button>
          ) : (
            <button className="btn btn-primary" id="submit-placement-test" onClick={() => void submit()} disabled={submitting}>
              <Send size={16} /> {submitting ? 'Submitting...' : `Submit (${answeredCount}/${questions.length})`}
            </button>
          )}
        </div>
      </div>
    </AppShell>
  );
}

interface ResultViewProps {
  title: string;
  result: PlacementResult;
  onRetake: () => void;
  onRevise: () => void;
}

function ResultView({ title, result, onRetake, onRevise }: ResultViewProps) {
  return (
    <AppShell title="Test Result" breadcrumb="Placement">
      <div style={{ maxWidth: 820 }}>
        <div className="card animate-fade-in" style={{ padding: 24, display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
          <MemoryRing strength={result.score} size={110} strokeWidth={10} caption="Score" />
          <div style={{ flex: 1, minWidth: 220 }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>{title}</p>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: '4px 0 8px' }}>
              {result.correct} / {result.total} correct
            </h1>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-secondary btn-sm" onClick={onRetake}><RotateCcw size={14} /> Retake</button>
              <Link to="/placement" className="btn btn-ghost btn-sm">All tests</Link>
            </div>
          </div>
        </div>

        {/* Per-subject breakdown */}
        <div className="card animate-fade-in" style={{ padding: 20, marginBottom: 16 }}>
          <h3 style={{ fontWeight: 600, fontSize: '0.9375rem', marginBottom: 12 }}>By subject</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {result.perSubject.map(s => (
              <ProgressBar key={s.subject} value={Math.round((s.correct / s.total) * 100)} label={`${s.subject} · ${s.correct}/${s.total}`} showLabel />
            ))}
          </div>
        </div>

        {/* Weak topics -> revision */}
        <div className="card animate-fade-in" style={{ padding: 20, marginBottom: 16, border: result.weakTopics.length ? '1px solid rgba(245,158,11,0.35)' : undefined }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Target size={16} style={{ color: 'var(--color-accent)' }} />
            <h3 style={{ fontWeight: 600, fontSize: '0.9375rem' }}>Added to your revision queue</h3>
          </div>
          {result.weakTopics.length === 0 ? (
            <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
              {result.correct === result.total
                ? 'Perfect score — nothing to add.'
                : 'None of your mistakes map to topics in your notes yet. Add notes for these subjects to get targeted revision.'}
            </p>
          ) : (
            <>
              <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: 12 }}>
                These topics from your notes matched questions you got wrong. They are now due and at the top of today's revision.
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                {result.weakTopics.map(t => (
                  <span key={t.id} className="badge" style={{ background: 'var(--color-accent-soft)', color: 'var(--color-accent)' }}>
                    {t.name} · {t.category}
                  </span>
                ))}
              </div>
              <button className="btn btn-primary btn-sm" id="revise-weak-topics" onClick={onRevise}>Revise these now</button>
            </>
          )}
        </div>

        {/* Answer review */}
        <h3 style={{ fontWeight: 600, fontSize: '0.9375rem', margin: '20px 0 10px' }}>Answer review</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {result.review.map((r, i) => (
            <div key={r.questionId} className="card" style={{ padding: 16 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                {r.isCorrect
                  ? <CheckCircle2 size={18} style={{ color: 'var(--color-success)', flexShrink: 0, marginTop: 2 }} />
                  : <XCircle size={18} style={{ color: 'var(--color-danger)', flexShrink: 0, marginTop: 2 }} />}
                <div style={{ flex: 1 }}>
                  <p style={{ fontWeight: 600, fontSize: '0.875rem', marginBottom: 6 }}>{i + 1}. {r.questionText}</p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                    Your answer: {r.selectedIndex === null ? <em>skipped</em> : r.options[r.selectedIndex]}
                  </p>
                  {!r.isCorrect && (
                    <p style={{ fontSize: '0.8rem', color: 'var(--color-success)' }}>Correct: {r.options[r.correctIndex]}</p>
                  )}
                  <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: 6 }}>{r.explanation}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
