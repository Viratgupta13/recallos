import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, X, Zap } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { HEIGHT, WIDTH, buildCurve, readOncePath, yFor } from './curve';
import type { Mode } from './curve';
import './landing.css';

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** Adds data-in once the block scrolls into view, which starts its CSS animation. */
function Scene({ className, children, label }: { className: string; children: ReactNode; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setSeen(true); io.disconnect(); } },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);

  return (
    <div ref={ref} className={className} data-in={seen || undefined} role={label ? 'group' : undefined} aria-label={label}>
      {children}
    </div>
  );
}

function Logo() {
  return (
    <span className="lp-logo">
      <span className="lp-logo-mark"><Zap size={17} color="white" /></span>
      <span>Recall<b>OS</b></span>
    </span>
  );
}

/* ─── Hero: the forgetting curve ─────────────────────────────────────────── */

const DRAW_SECONDS = 4.2;

function ForgettingCurve() {
  const [mode, setMode] = useState<Mode>('keep');
  const { segments, reviews } = useMemo(() => buildCurve(mode), [mode]);
  const total = segments.reduce((sum, s) => sum + s.width, 0);
  const starts = segments.map((_, i) => segments.slice(0, i).reduce((sum, s) => sum + s.width, 0));
  const at = (w: number) => `${((w / total) * DRAW_SECONDS + 0.4).toFixed(2)}s`;

  return (
    <div className="lp-curve">
      <div className="lp-curve-bar">
        <div className="lp-switch" role="group" aria-label="What happens to your memory">
          <button type="button" aria-pressed={mode === 'keep'} onClick={() => setMode('keep')}>I revise on time</button>
          <button type="button" aria-pressed={mode === 'skip'} onClick={() => setMode('skip')}>I skip one</button>
        </div>
        <p aria-live="polite">
          {mode === 'keep'
            ? 'Each good answer pushes the next review further away: 1, 6, 16, then 45 days.'
            : 'Miss a review, forget the answer, and the topic comes back the very next day.'}
        </p>
      </div>

      {/* key restarts the drawing when the mode changes */}
      <div className="lp-plot" key={mode}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
          <path className="lp-once" d={readOncePath} />
          {reviews.map((r, i) => (
            <line
              key={r.label} className="lp-jump" x1={r.x} x2={r.x} y1={r.y} y2={yFor(1)}
              style={vars({ '--at': at(starts[i] + segments[i].width) })}
            />
          ))}
          {segments.map((s, i) => (
            <path
              key={s.d} className="lp-decay" data-lost={s.lost || undefined} d={s.d} pathLength={1}
              style={vars({ '--at': at(starts[i]), '--for': `${((s.width / total) * DRAW_SECONDS).toFixed(2)}s` })}
            />
          ))}
        </svg>
        <span className="lp-tag lp-tag-once">Read once, never recalled</span>
        {reviews.map((r, i) => (
          <span
            key={r.label} className="lp-review" data-failed={r.failed || undefined} data-last={i === reviews.length - 1 || undefined}
            style={vars({
              '--x': `${(r.x / WIDTH) * 100}%`,
              '--y': `${(yFor(1) / HEIGHT) * 100}%`,
              '--at': at(starts[i] + segments[i].width),
            })}
          >
            <i /><em>{r.label}</em>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ─── Grading a real answer ──────────────────────────────────────────────── */

// This answer and its 80% score came from the running app (Gemini grading).
const ANSWER: { text: string; concept?: number }[] = [
  { text: 'TCP ' },
  { text: 'sets up a connection first', concept: 0 },
  { text: ' with a handshake, ' },
  { text: 'checks that every packet arrives', concept: 1 },
  { text: ' and ' },
  { text: 'puts them back in order', concept: 2 },
  { text: '. UDP just sends the data with no guarantee, so it is faster and ' },
  { text: 'suits games and video calls', concept: 3 },
  { text: '.' },
];
const REMEMBERED = ['connection-oriented', 'reliability', 'ordering', 'use cases'];

function GradedAnswer() {
  return (
    <Scene className="lp-grade" label="A graded answer: 80 percent. Remembered four concepts, missed flow control.">
      <div className="lp-sheet">
        <p className="lp-q">What is the difference between TCP and UDP? When would you use each?</p>
        <p className="lp-a">
          {ANSWER.map(({ text, concept }) =>
            concept === undefined
              ? <span key={text}>{text}</span>
              : <mark key={text} style={vars({ '--i': concept })}>{text}</mark>)}
        </p>
      </div>
      <div className="lp-result">
        <div className="lp-ring">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="52" />
            <circle className="lp-ring-fill" cx="60" cy="60" r="52" pathLength={100} />
          </svg>
          <strong>80%</strong>
        </div>
        <ul>
          {REMEMBERED.map((c, i) => (
            <li key={c} style={vars({ '--i': i })}><Check size={15} aria-hidden="true" />{c}</li>
          ))}
          <li className="lp-miss" style={vars({ '--i': 5 })}><X size={15} aria-hidden="true" />flow control</li>
        </ul>
      </div>
    </Scene>
  );
}

/* ─── Forgetting radar ───────────────────────────────────────────────────── */

// Demo-account topics. Closer to the centre = more likely forgotten.
const TOPICS = [
  { name: 'TCP vs UDP', risk: 'high', angle: 38, radius: 15 },
  { name: 'Three-Way Handshake', risk: 'high', angle: 205, radius: 19 },
  { name: 'Deadlock Prevention', risk: 'medium', angle: 122, radius: 29 },
  { name: 'CPU Scheduling', risk: 'medium', angle: 300, radius: 28 },
  { name: 'ACID Properties', risk: 'low', angle: 75, radius: 42 },
  { name: 'Graph Algorithms', risk: 'low', angle: 168, radius: 43 },
  { name: 'React Hooks', risk: 'low', angle: 255, radius: 41 },
] as const;
const RISK_LABEL = { high: 'Revise now', medium: 'Within 2 days', low: 'Safe for now' };
const SWEEP_SECONDS = 6;

function Radar() {
  const [active, setActive] = useState<string | null>(null);
  return (
    <Scene className="lp-radar">
      <div className="lp-dish" aria-hidden="true" style={vars({ '--sweep': `${SWEEP_SECONDS}s` })}>
        <div className="lp-beam" />
        {TOPICS.map((t) => {
          const rad = (t.angle * Math.PI) / 180;
          return (
            <span
              key={t.name} className="lp-dot" data-risk={t.risk} data-active={active === t.name || undefined}
              style={vars({
                left: `${50 + Math.sin(rad) * t.radius}%`,
                top: `${50 - Math.cos(rad) * t.radius}%`,
                '--at': `${((t.angle / 360) * SWEEP_SECONDS).toFixed(2)}s`,
              })}
            />
          );
        })}
      </div>
      <ul className="lp-topics">
        {TOPICS.map((t) => (
          <li
            key={t.name} data-risk={t.risk} data-active={active === t.name || undefined}
            onPointerEnter={() => setActive(t.name)} onPointerLeave={() => setActive(null)}
          >
            <i aria-hidden="true" />{t.name}<span>{RISK_LABEL[t.risk]}</span>
          </li>
        ))}
      </ul>
    </Scene>
  );
}

/* ─── Mock test feeds revision ───────────────────────────────────────────── */

const OPTIONS = ['Mutual exclusion', 'Hold and wait', 'Preemption', 'Circular wait'];
const PICKED = 3;
const CORRECT = 2;
// `from` = place before the mock test, array order = place after it.
const QUEUE = [
  { name: 'Deadlock Prevention', from: 3 },
  { name: 'TCP vs UDP', from: 0 },
  { name: 'Three-Way Handshake', from: 1 },
  { name: 'CPU Scheduling', from: 2 },
];

function MockTestLoop() {
  return (
    <Scene className="lp-loop">
      <div className="lp-sheet">
        <p className="lp-q">Which is NOT one of the four necessary conditions for deadlock?</p>
        <ol className="lp-options">
          {OPTIONS.map((o, i) => (
            <li key={o} data-state={i === PICKED ? 'wrong' : i === CORRECT ? 'right' : undefined}>
              {o}
              {i === PICKED && <span>Your answer</span>}
              {i === CORRECT && <span>Correct</span>}
            </li>
          ))}
        </ol>
      </div>
      <div className="lp-queue">
        <h3>Next revision</h3>
        <ol>
          {QUEUE.map((q, i) => (
            <li key={q.name} data-weak={i === 0 || undefined} style={vars({ '--shift': q.from - i })}>
              {q.name}{i === 0 && <span>Weak in mock test</span>}
            </li>
          ))}
        </ol>
      </div>
    </Scene>
  );
}

/* ─── Page ───────────────────────────────────────────────────────────────── */

export default function LandingPage() {
  const signedIn = useAuthStore((s) => s.isAuthenticated);
  const primary = signedIn
    ? <Link className="btn btn-primary btn-lg" to="/dashboard">Open your dashboard</Link>
    : <Link className="btn btn-primary btn-lg" to="/login?demo">Try the demo</Link>;

  return (
    <div className="lp">
      <header className="lp-top">
        <Logo />
        <nav aria-label="Account">
          {signedIn
            ? <Link className="btn btn-secondary btn-sm" to="/dashboard">Dashboard</Link>
            : <>
                <Link className="btn btn-ghost btn-sm" to="/login">Sign in</Link>
                <Link className="btn btn-secondary btn-sm" to="/register">Create account</Link>
              </>}
        </nav>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-hero-copy">
            <h1>Catch it before you forget it.</h1>
            <div>
              <p>RecallOS turns your notes into questions, then brings each topic back just before it slips away.</p>
              <div className="lp-actions">
                {primary}
                {!signedIn && <Link className="btn btn-secondary btn-lg" to="/register">Create account</Link>}
              </div>
            </div>
          </div>
          <ForgettingCurve />
        </section>

        <section className="lp-section">
          <div className="lp-head">
            <h2>Say it in your own words</h2>
            <p>Paste notes or drop in a PDF and you get questions back. Type what you remember, and see which ideas you covered and which one you left out.</p>
          </div>
          <GradedAnswer />
        </section>

        <section className="lp-section lp-section-split">
          <div className="lp-head">
            <h2>See what is slipping</h2>
            <p>The Forgetting Radar estimates how likely you are to have forgotten each topic. The closer to the centre, the sooner you should revise it.</p>
          </div>
          <Radar />
        </section>

        <section className="lp-section">
          <div className="lp-head">
            <h2>Get it wrong once, revise it next</h2>
            <p>Ten timed placement tests cover aptitude, DSA, OOP, DBMS, OS, networks and coding. Every wrong answer moves its topic to the front of your next revision.</p>
          </div>
          <MockTestLoop />
        </section>

        <section className="lp-end">
          <h2><s>Stop rereading.</s> Start remembering.</h2>
          <div className="lp-actions">{primary}</div>
          {!signedIn && <p>The demo account is already filled in. No sign-up needed.</p>}
        </section>
      </main>

      <footer className="lp-foot">
        <span>© {new Date().getFullYear()} Virat Gupta. All rights reserved.</span>
        <a href="https://github.com/Viratgupta13/recallos" target="_blank" rel="noopener noreferrer">GitHub</a>
      </footer>
    </div>
  );
}
