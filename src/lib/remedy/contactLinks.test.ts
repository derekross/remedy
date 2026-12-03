import { describe, expect, it } from 'vitest';

import { contactUrl, normalizePhone, parseContactInput, parseContactTag } from './contactLinks';

describe('contact links', () => {
  it('normalizes international numbers and rejects local ones', () => {
    expect(normalizePhone('+961 70 123 456')).toBe('96170123456');
    expect(normalizePhone('00961-70-123456')).toBe('96170123456');
    expect(normalizePhone('70 123 456')).toBeUndefined();
    expect(normalizePhone('+961 70 abc')).toBeUndefined();
  });

  it('builds links only from validated values', () => {
    const wa = parseContactInput('whatsapp', '+961 70 123 456');
    expect(wa && contactUrl(wa, 'Hi & hello')).toBe('https://wa.me/96170123456?text=Hi%20%26%20hello');
    const tg = parseContactInput('telegram', '@remedy_help');
    expect(tg && contactUrl(tg)).toBe('https://t.me/remedy_help');
    const sig = parseContactInput('signal', '+44 7700 900123');
    expect(sig && contactUrl(sig)).toBe('https://signal.me/#p/+447700900123');
  });

  it('drops hostile or malformed contact tags', () => {
    expect(parseContactTag(['contact', 'whatsapp', 'javascript:alert(1)'])).toBeUndefined();
    expect(parseContactTag(['contact', 'whatsapp', '96170123456/../evil'])).toBeUndefined();
    expect(parseContactTag(['contact', 'email', 'a@b.c'])).toBeUndefined();
    expect(parseContactTag(['contact', 'whatsapp', '96170123456'])).toEqual({ channel: 'whatsapp', value: '96170123456' });
  });
});
