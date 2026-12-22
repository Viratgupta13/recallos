// Geometry for the landing page's forgetting curve.
// The gaps are what the app's SM-2 scheduler gives for perfect answers
// (server/src/lib/scheduler.ts). A failed answer comes back the next day.

export const WIDTH = 1000;
export const HEIGHT = 300;
const TOP = 24;
const BOTTOM = 276;
const LEFT = 16;
const AT_REVIEW = 0.66; // how much is left when a review arrives on time
const K = -Math.log(AT_REVIEW);

export type Mode = 'keep' | 'skip';

export interface Segment {
  d: string;
  lost: boolean;
  width: number;
}

export interface Review {
  x: number;
  y: number; // memory just before the review
  label: string;
  failed: boolean;
}

// width = drawn width (gaps are squeezed so day 1 and day 68 fit on one line)
// stretch > 1 = the review came late, so the curve keeps falling
const PLANS: Record<Mode, { width: number; stretch: number; label: string }[]> = {
  keep: [
    { width: 90, stretch: 1, label: 'Day 1' },
    { width: 190, stretch: 1, label: 'Day 7' },
    { width: 280, stretch: 1, label: 'Day 23' },
    { width: 408, stretch: 1, label: 'Day 68' },
  ],
  skip: [
    { width: 90, stretch: 1, label: 'Day 1' },
    { width: 440, stretch: 5, label: 'Missed' },
    { width: 140, stretch: 1, label: 'Next day' },
    { width: 298, stretch: 1, label: '6 days on' },
  ],
};

export const yFor = (memory: number) => TOP + (BOTTOM - TOP) * (1 - memory);

function decayPath(x0: number, width: number, stretch: number): string {
  const steps = 40;
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    d += `${i ? 'L' : 'M'}${(x0 + u * width).toFixed(1)} ${yFor(Math.exp(-K * stretch * u)).toFixed(1)}`;
  }
  return d;
}

export function buildCurve(mode: Mode): { segments: Segment[]; reviews: Review[] } {
  const segments: Segment[] = [];
  const reviews: Review[] = [];
  let x = LEFT;
  for (const { width, stretch, label } of PLANS[mode]) {
    const failed = stretch > 1;
    segments.push({ d: decayPath(x, width, stretch), lost: failed, width });
    x += width;
    reviews.push({ x, y: yFor(Math.exp(-K * stretch)), label, failed });
  }
  return { segments, reviews };
}

// What happens to something you read once and never recall.
export const readOncePath = decayPath(LEFT, WIDTH - LEFT * 2, (WIDTH - LEFT * 2) / 90);
