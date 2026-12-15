import { describe, expect, it } from 'vitest';
import { capitalize, truncate, getInitials, formatNextReview, getMemoryColor } from './utils';

describe('utils', () => {
  it('capitalizes and truncates', () => {
    expect(capitalize('high')).toBe('High');
    expect(truncate('spaced repetition', 6).startsWith('spaced')).toBe(true);
  });

  it('builds initials from a name', () => {
    expect(getInitials('Aryan Sharma')).toBe('AS');
  });

  it('describes the next review date', () => {
    const day = 24 * 60 * 60 * 1000;
    expect(formatNextReview(new Date(Date.now() - day).toISOString())).toBe('Due today');
    expect(formatNextReview(new Date(Date.now() + day).toISOString())).toBe('Tomorrow');
    expect(formatNextReview(new Date(Date.now() + 3 * day).toISOString())).toBe('In 3 days');
  });

  it('colours memory strength from weak to strong', () => {
    expect(getMemoryColor(20)).not.toBe(getMemoryColor(95));
  });
});
