import { describe, expect, it } from 'vitest';

import { claimTemplate, licenseMessage, parseLicenseMessage } from './verification';

describe('pharmacist claim privacy', () => {
  it('never puts the registration number in the public claim', () => {
    const input = { role: 'pharmacist' as const, name: 'Test Pharmacist', area: 'Downtown', pharmacy: 'Corner Pharmacy', license: '12345' };
    const event = claimTemplate(input);
    expect(event.tags.some(([n]) => n === 'license')).toBe(false);
    expect(JSON.stringify(event)).not.toContain('12345');
  });

  it('round-trips the private license message', () => {
    expect(parseLicenseMessage(licenseMessage('LB-778 21'))).toBe('LB-778 21');
    expect(parseLicenseMessage('hello')).toBeUndefined();
  });
});
