/**
 * What this device did with reports: offers it reported, and offers it hid for
 * itself. Stored only in this browser (never published), so a report stays
 * anonymous and "Hide it for me" changes nothing for anyone else.
 */
export interface MyReports {
  /** Offer event id → when this device reported it (unix seconds). */
  reported: Record<string, number>;
  /** Offer event id → when this device hid it. */
  hidden: Record<string, number>;
}

export const MY_REPORTS_KEY = 'remedy:my-reports';
export const EMPTY_MY_REPORTS: MyReports = { reported: {}, hidden: {} };
/** Forget entries after this long (offers expire well before then). */
const KEEP_S = 180 * 24 * 60 * 60;

const isIdMap = (v: unknown): v is Record<string, number> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every((n) => typeof n === 'number');

export function parseMyReports(raw: string | null, now = Math.floor(Date.now() / 1000)): MyReports {
  try {
    const v = raw ? (JSON.parse(raw) as Partial<MyReports>) : {};
    const keep = (m: unknown) => Object.fromEntries(Object.entries(isIdMap(m) ? m : {}).filter(([, at]) => now - at < KEEP_S));
    return { reported: keep(v.reported), hidden: keep(v.hidden) };
  } catch {
    return EMPTY_MY_REPORTS;
  }
}

const now = () => Math.floor(Date.now() / 1000);
export const markReported = (m: MyReports, id: string): MyReports => ({ ...m, reported: { ...m.reported, [id]: now() } });
export const hideOffer = (m: MyReports, id: string): MyReports => ({ ...m, hidden: { ...m.hidden, [id]: now() } });
export const unhideOffer = (m: MyReports, id: string): MyReports => {
  const hidden = { ...m.hidden };
  delete hidden[id];
  return { ...m, hidden };
};
export const isReportedByMe = (m: MyReports, id: string) => id in m.reported;
export const isHiddenByMe = (m: MyReports, id: string) => id in m.hidden;
