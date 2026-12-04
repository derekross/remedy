import { describe, expect, it } from 'vitest';

import { clientIp, netKey } from './net';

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

describe('netKey (rate limits per network)', () => {
  it('keeps IPv4 as is, and IPv4-mapped IPv6 as IPv4', () => {
    expect(netKey('203.0.113.7')).toBe('203.0.113.7');
    expect(netKey('::ffff:203.0.113.7')).toBe('203.0.113.7');
  });
  it('groups IPv6 by /64', () => {
    expect(netKey('2600:3c02:1:2:aaaa:bbbb:cccc:dddd')).toBe('2600:3c02:1:2::/64');
    expect(netKey('2600:3c02:1:2::99')).toBe('2600:3c02:1:2::/64');
    expect(netKey('2600:3c02::1')).toBe('2600:3c02:0:0::/64');
    expect(netKey('::1')).toBe('0:0:0:0::/64');
  });
});
