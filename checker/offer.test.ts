import { describe, expect, it } from 'vitest';

import { offerMismatch, type ApprovedOffer } from './offer.ts';

const P: ApprovedOffer = { ingredient: 'paracetamol', strength: '500 mg', form: 'tablet', expiry: '2028-06', nameEn: 'Paracetamol', brandKey: 'panadol' };
/** Exactly what the app's offerTags() publishes for P. */
const good = () => ({
  content: '',
  tags: [
    ['d', 'x'], ['title', 'Paracetamol 500 mg tablet'], ['t', 'medex'], ['t', 'medex-have'],
    ['L', 'medex/ingredient'], ['l', 'paracetamol', 'medex/ingredient'], ['L', 'medex/brand'], ['l', 'panadol', 'medex/brand'],
    ['name', 'Paracetamol'], ['strength', '500 mg'], ['form', 'tablet'], ['expiry', '2028-06'],
    ['location', 'San Francisco'], ['g', '9q8y'], ['status', 'active'], ['published_at', '1'],
    ['imeta', 'url https://blossom.example/abc.jpg'], ['alt', 'Remedy medicine offer: Paracetamol 500 mg'],
  ],
});
const swap = (name: string, value: string[]) => { const e = good(); e.tags = e.tags.map((t) => (t[0] === name ? value : t)); return e; };

describe('offerMismatch (/attest binds everything the card shows)', () => {
  it('accepts exactly what the app publishes', () => {
    expect(offerMismatch(good(), P)).toBeNull();
    const plain = { ...P, strength: '', expiry: null, brandKey: '' };
    const e = good();
    e.tags = e.tags.filter(([n, , ns]) => n !== 'strength' && n !== 'expiry' && ns !== 'medex/brand' && !(n === 'L' && ns === undefined && false)).filter((t) => !(t[0] === 'L' && t[1] === 'medex/brand'));
    e.tags = e.tags.map((t) => (t[0] === 'title' ? ['title', 'Paracetamol tablet'] : t));
    expect(offerMismatch(e, plain)).toBeNull();
  });
  it('refuses a different name, title or brand label (a "Xanax" card on a paracetamol approval)', () => {
    expect(offerMismatch(swap('name', ['name', 'Xanax 2 mg']), P)).toBe('name');
    expect(offerMismatch(swap('title', ['title', 'Xanax 2 mg tablet']), P)).toBe('title');
    const e = good(); e.tags = e.tags.map((t) => (t[1] === 'panadol' ? ['l', 'xanax', 'medex/brand'] : t));
    expect(offerMismatch(e, P)).toBe('brand');
  });
  it('refuses free text, unknown tags, extra labels and odd areas', () => {
    expect(offerMismatch({ ...good(), content: 'call me' }, P)).toBe('content');
    expect(offerMismatch({ ...good(), tags: [...good().tags, ['summary', 'Xanax']] }, P)).toBe('unknown tag');
    expect(offerMismatch({ ...good(), tags: [...good().tags, ['l', 'alprazolam', 'medex/ingredient']] }, P)).toBe('ingredient');
    expect(offerMismatch(swap('location', ['location', 'x'.repeat(200)]), P)).toBe('location');
    expect(offerMismatch(swap('g', ['g', '9q8yyzz']), P)).toBe('geohash');
    expect(offerMismatch({ ...good(), tags: [...good().tags, ['imeta', 'url https://evil.example/2.jpg']] }, P)).toBe('imeta/alt');
  });
  it('still refuses the medicine fields themselves', () => {
    expect(offerMismatch(swap('strength', ['strength', '1000 mg']), P)).toBe('strength');
    expect(offerMismatch(swap('form', ['form', 'syrup']), P)).toBe('form');
    expect(offerMismatch(swap('expiry', ['expiry', '2030-01']), P)).toBe('expiry');
  });
});
