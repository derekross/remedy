import { describe, expect, it } from 'vitest';

import { isMobileDevice } from './webcam';

const ua = (userAgent: string, maxTouchPoints = 0, mobile?: boolean) =>
  ({ userAgent, maxTouchPoints, ...(mobile === undefined ? {} : { userAgentData: { mobile } }) });

describe('isMobileDevice', () => {
  it('trusts the browser’s own mobile flag when present', () => {
    expect(isMobileDevice(ua('Mozilla/5.0 (X11; Linux x86_64) Chrome/140', 0, false))).toBe(false);
    expect(isMobileDevice(ua('Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile', 5, true))).toBe(true);
  });
  it('treats Linux, Windows and Mac laptops as laptops (webcam)', () => {
    expect(isMobileDevice(ua('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko Firefox/140.0'))).toBe(false);
    expect(isMobileDevice(ua('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140', 10))).toBe(false);
    expect(isMobileDevice(ua('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Safari/605', 0))).toBe(false);
  });
  it('treats phones and iPads as mobile (native camera)', () => {
    expect(isMobileDevice(ua('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile/15E148'))).toBe(true);
    expect(isMobileDevice(ua('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Safari/605', 5))).toBe(true);
  });
});
