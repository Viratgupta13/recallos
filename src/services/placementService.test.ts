import { describe, expect, it } from 'vitest';
import { placementService } from './placementService';
import bank from '../../shared/placement-bank.json';

type BankQ = { id: string; answerIndex: number };
const osBank = (bank as Record<string, BankQ[]>)['pt-7'];

describe('placementService (mock mode)', () => {
  it('serves questions without the answer key', async () => {
    const qs = await placementService.getQuestions('pt-7');
    expect(qs).toHaveLength(12);
    for (const q of qs) {
      expect(q.options).toHaveLength(4);
      expect(q).not.toHaveProperty('answerIndex');
      expect(q).not.toHaveProperty('explanation');
    }
  });

  it('scores a perfect test as 100 with nothing added to revision', async () => {
    const answers = Object.fromEntries(osBank.map(q => [q.id, q.answerIndex]));
    const r = await placementService.submit('pt-7', answers, 60);
    expect(r.score).toBe(100);
    expect(r.correct).toBe(12);
    expect(r.weakTopics).toEqual([]);
  });

  it('treats skipped questions as wrong and flags the subject topics', async () => {
    const r = await placementService.submit('pt-7', {}, 30);
    expect(r.score).toBe(0);
    expect(r.review.every(x => x.selectedIndex === null && !x.isCorrect)).toBe(true);
    expect(r.weakTopics.length).toBeGreaterThan(0);
    expect(r.weakTopics.every(t => t.category === 'Operating Systems')).toBe(true);
  });
});
