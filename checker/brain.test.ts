import { describe, expect, it, vi } from 'vitest';

import { NOT_FOUND, REFUSAL, answerQuestion } from './brain';

const sources = [{ id: 'card:metformin', type: 'card' as const, title: 'Metformin', text: 'Brands: Glucophage.' }];

describe('answerQuestion', () => {
  it('refuses dose questions without calling the model', async () => {
    const complete = vi.fn();
    const out = await answerQuestion({ question: 'كم حبة آخذ؟', lang: 'ar', sources }, complete);
    expect(out).toEqual({ answer: REFUSAL.ar, citations: [], status: 'refused' });
    expect(complete).not.toHaveBeenCalled();
  });

  it('returns a cited answer', async () => {
    const out = await answerQuestion({ question: 'Glucophage?', lang: 'en', sources }, async () => 'Glucophage is metformin [card:metformin].');
    expect(out).toMatchObject({ status: 'answered', citations: ['card:metformin'] });
  });

  it('hides answers that cite nothing it was given', async () => {
    const out = await answerQuestion({ question: 'Glucophage?', lang: 'fr', sources }, async () => 'Take aspirin instead [card:aspirin].');
    expect(out).toEqual({ answer: NOT_FOUND.fr, citations: [], status: 'not_found' });
  });

  it('passes on NOT_FOUND from the model', async () => {
    const out = await answerQuestion({ question: 'Glucophage?', lang: 'en', sources }, async () => 'NOT_FOUND');
    expect(out.status).toBe('not_found');
  });
});
