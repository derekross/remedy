import { describe, expect, it } from 'vitest';

import { EMPTY_MY_REPORTS, hideOffer, isHiddenByMe, isReportedByMe, markReported, parseMyReports, unhideOffer } from './myReports';

describe('my reports (this device only)', () => {
  it('marks reported, hides and unhides', () => {
    let m = markReported(EMPTY_MY_REPORTS, 'a');
    expect(isReportedByMe(m, 'a')).toBe(true);
    expect(isHiddenByMe(m, 'a')).toBe(false);
    m = hideOffer(m, 'a');
    expect(isHiddenByMe(m, 'a')).toBe(true);
    m = unhideOffer(m, 'a');
    expect(isHiddenByMe(m, 'a')).toBe(false);
    expect(isReportedByMe(m, 'a')).toBe(true);
  });
  it('round-trips through storage and survives junk', () => {
    const m = hideOffer(markReported(EMPTY_MY_REPORTS, 'a'), 'a');
    expect(parseMyReports(JSON.stringify(m))).toEqual(m);
    expect(parseMyReports('not json')).toEqual(EMPTY_MY_REPORTS);
    expect(parseMyReports('{"reported":[1],"hidden":{"x":"y"}}')).toEqual(EMPTY_MY_REPORTS);
  });
  it('forgets very old entries', () => {
    const now = 2_000_000_000;
    expect(parseMyReports(JSON.stringify({ reported: { old: now - 365 * 86400, new: now - 60 }, hidden: {} }), now).reported).toEqual({ new: now - 60 });
  });
});
