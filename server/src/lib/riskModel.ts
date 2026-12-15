// Forgetting-risk model: logistic regression, P(forgot | memory state).
//
// Training data: RecallOS has no real review history yet, so the model is
// trained on reviews SIMULATED from an exponential forgetting curve
// (P(recall) = exp(-days / stability), the Ebbinghaus model used by
// spaced-repetition research), where stability grows with memory strength and
// the review interval and shrinks for topics a mock test showed are weak.
// The simulation is seeded, so training is deterministic. Once enough real
// attempts exist, the same trainer can be fed real (features, forgot) rows.

const DAY_MS = 24 * 60 * 60 * 1000;

export interface RiskFeaturesInput {
  memoryStrength: number; // 0-100
  daysSinceReview: number;
  intervalDays: number;
  reviewCount: number;
  placementWeak: boolean;
}

export const FEATURE_NAMES = [
  'memoryStrength',
  'log(1 + daysSinceReview)',
  'overdueRatio',
  'log(1 + reviewCount)',
  'placementWeak',
] as const;

export function features(i: RiskFeaturesInput): number[] {
  const days = Math.max(0, i.daysSinceReview);
  return [
    i.memoryStrength / 100,
    Math.log1p(days),
    Math.min(5, days / Math.max(1, i.intervalDays)),
    Math.log1p(Math.max(0, i.reviewCount)),
    i.placementWeak ? 1 : 0,
  ];
}

// ─── Simulation ───────────────────────────────────────────────────────────────

// Small seeded PRNG (mulberry32) so the training set is reproducible.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Sample {
  x: number[];
  y: 0 | 1; // 1 = forgot
}

export function simulateReviews(n: number, seed = 42): Sample[] {
  const rand = rng(seed);
  const out: Sample[] = [];
  for (let k = 0; k < n; k++) {
    const memoryStrength = 5 + rand() * 95;
    const reviewCount = Math.floor(rand() * 10);
    const intervalDays = [1, 1, 6, 15, 30, 60, 90, 120, 150, 180][reviewCount];
    const daysSinceReview = rand() * (intervalDays * 3 + 10);
    const placementWeak = rand() < 0.15;
    const stability = (2 + intervalDays) * (0.25 + 1.5 * (memoryStrength / 100)) * (placementWeak ? 0.6 : 1);
    const pRecall = Math.exp(-daysSinceReview / stability);
    out.push({
      x: features({ memoryStrength, daysSinceReview, intervalDays, reviewCount, placementWeak }),
      y: rand() < pRecall ? 0 : 1,
    });
  }
  return out;
}

// ─── Logistic regression ─────────────────────────────────────────────────────

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

export interface LogisticModel {
  weights: number[]; // on standardized features
  bias: number;
  mean: number[];
  std: number[];
}

export function train(samples: Sample[], epochs = 600, learningRate = 0.3, l2 = 0.001): LogisticModel {
  const d = samples[0].x.length;
  const mean = Array.from({ length: d }, (_, j) => samples.reduce((s, r) => s + r.x[j], 0) / samples.length);
  const std = Array.from({ length: d }, (_, j) =>
    Math.sqrt(samples.reduce((s, r) => s + (r.x[j] - mean[j]) ** 2, 0) / samples.length) || 1
  );
  const X = samples.map((r) => r.x.map((v, j) => (v - mean[j]) / std[j]));
  const w = new Array(d).fill(0);
  let b = 0;

  // Full-batch gradient descent on log-loss with L2 regularization.
  for (let e = 0; e < epochs; e++) {
    const gw = new Array(d).fill(0);
    let gb = 0;
    for (let i = 0; i < X.length; i++) {
      const err = sigmoid(X[i].reduce((s, v, j) => s + v * w[j], b)) - samples[i].y;
      for (let j = 0; j < d; j++) gw[j] += err * X[i][j];
      gb += err;
    }
    for (let j = 0; j < d; j++) w[j] -= learningRate * (gw[j] / X.length + l2 * w[j]);
    b -= learningRate * (gb / X.length);
  }
  return { weights: w, bias: b, mean, std };
}

export function predict(model: LogisticModel, x: number[]): number {
  const z = x.reduce((s, v, j) => s + ((v - model.mean[j]) / model.std[j]) * model.weights[j], model.bias);
  return sigmoid(z);
}

export interface Evaluation {
  accuracy: number;
  auc: number;
  n: number;
}

export function evaluate(model: LogisticModel, samples: Sample[]): Evaluation {
  const scored = samples.map((s) => ({ p: predict(model, s.x), y: s.y }));
  const accuracy = scored.filter((s) => (s.p >= 0.5 ? 1 : 0) === s.y).length / scored.length;
  // AUC = probability a random "forgot" case is ranked above a random "recalled" one.
  const pos = scored.filter((s) => s.y === 1).map((s) => s.p);
  const neg = scored.filter((s) => s.y === 0).map((s) => s.p);
  let wins = 0;
  for (const p of pos) for (const q of neg) wins += p > q ? 1 : p === q ? 0.5 : 0;
  const auc = pos.length && neg.length ? wins / (pos.length * neg.length) : 0.5;
  return { accuracy, auc, n: samples.length };
}

// Trained once per process (a few hundred ms), then cached.
let cached: LogisticModel | null = null;
export function riskModel(): LogisticModel {
  if (!cached) cached = train(simulateReviews(3000, 42));
  return cached;
}

// Probability (0-1) that the student has forgotten this topic right now.
export function forgetProbability(
  state: { memoryStrength: number; lastReviewed?: Date | string | null; nextReview: Date | string; intervalDays?: number | null; reviewCount?: number | null },
  now = new Date(),
  placementWeak = false
): number {
  const next = new Date(state.nextReview).getTime();
  const last = state.lastReviewed ? new Date(state.lastReviewed).getTime() : next;
  const intervalDays = state.intervalDays && state.intervalDays > 0 ? state.intervalDays : Math.max(1, (next - last) / DAY_MS);
  return predict(
    riskModel(),
    features({
      memoryStrength: state.memoryStrength,
      daysSinceReview: (now.getTime() - last) / DAY_MS,
      intervalDays,
      reviewCount: state.reviewCount ?? 0,
      placementWeak,
    })
  );
}
