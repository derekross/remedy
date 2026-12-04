import { describe, expect, it } from 'vitest';

import { isAllowedAvatarUrl, mergeMetadata } from './avatar';

describe('isAllowedAvatarUrl', () => {
  it('allows https on Remedy’s Blossom servers', () => {
    expect(isAllowedAvatarUrl('https://blossom.ditto.pub/abc.jpg')).toBe(true);
    expect(isAllowedAvatarUrl('https://blossom.primal.net/abc')).toBe(true);
  });
  it('refuses other hosts, lookalikes, http, ports, credentials and junk', () => {
    for (const u of [
      'https://evil.example/a.jpg',
      'https://blossom.ditto.pub.evil.example/a.jpg',
      'https://evilblossom.ditto.pub/a.jpg',
      'http://blossom.ditto.pub/a.jpg',
      'https://blossom.ditto.pub:8443/a.jpg',
      'https://user:pw@blossom.ditto.pub/a.jpg',
      'data:image/png;base64,AAAA',
      'javascript:alert(1)',
      'not a url',
      '',
      undefined,
      42,
    ]) expect(isAllowedAvatarUrl(u)).toBe(false);
  });
});

describe('mergeMetadata', () => {
  const existing = { name: 'Rana', about: 'Pharmacist', nip05: 'r@x.org', picture: 'https://blossom.ditto.pub/old.jpg' };
  it('keeps every field it does not change', () => {
    expect(mergeMetadata(existing, { picture: 'https://blossom.ditto.pub/new.jpg' })).toEqual({ ...existing, picture: 'https://blossom.ditto.pub/new.jpg' });
  });
  it('removes a field set to undefined (remove photo) and nothing else', () => {
    expect(mergeMetadata(existing, { picture: undefined })).toEqual({ name: 'Rana', about: 'Pharmacist', nip05: 'r@x.org' });
  });
  it('works with no existing profile', () => {
    expect(mergeMetadata(undefined, { name: 'Sam' })).toEqual({ name: 'Sam' });
  });
});
