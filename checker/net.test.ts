import { describe, expect, it } from 'vitest';

import { clientIp } from './net';

describe('clientIp', () => {
  it('ignores X-Forwarded-For unless proxy trust is on', () => {
    expect(clientIp('203.0.113.9', '1.2.3.4', false)).toBe('203.0.113.9');
    expect(clientIp('127.0.0.1', '1.2.3.4', false)).toBe('127.0.0.1');
  });

  it('ignores X-Forwarded-For from a non-loopback peer even with trust on', () => {
    expect(clientIp('203.0.113.9', '1.2.3.4', true)).toBe('203.0.113.9');
  });

  it('uses the address our nginx sets when the peer is loopback', () => {
    expect(clientIp('127.0.0.1', '198.51.100.7', true)).toBe('198.51.100.7');
    expect(clientIp('::ffff:127.0.0.1', '2001:db8::1', true)).toBe('2001:db8::1');
    expect(clientIp('127.0.0.1', 'spoofed, 198.51.100.7', true)).toBe('198.51.100.7');
  });

  it('falls back to the peer when the header is missing or junk', () => {
    expect(clientIp('127.0.0.1', undefined, true)).toBe('127.0.0.1');
    expect(clientIp('127.0.0.1', '<script>', true)).toBe('127.0.0.1');
  });
});
