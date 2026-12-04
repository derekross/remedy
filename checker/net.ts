/** Network helpers for the checker, kept separate so they can be unit tested. */

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * The client's address for rate limits. X-Forwarded-For is client-controlled,
 * so it's used only with CHECKER_TRUST_PROXY=true AND when the connection comes
 * from this machine (our nginx, which overwrites the header with the real peer).
 */
export function clientIp(peer: string | undefined, forwardedFor: string | string[] | undefined, trustProxy: boolean): string {
  const remote = peer ?? 'unknown';
  if (!trustProxy || !LOOPBACK.has(remote)) return remote;
  const header = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor;
  // nginx sets exactly one address ($remote_addr); take the last hop to be safe.
  const last = (header ?? '').split(',').map((s) => s.trim()).filter(Boolean).pop();
  return last && /^[0-9a-fA-F:.]{2,45}$/.test(last) ? last : remote;
}

/**
 * The client's network for rate limits: the IPv4 address itself, or the /64 of an
 * IPv6 address (one home or phone usually gets a whole /64, so single addresses
 * would be free to rotate). IPv4-mapped IPv6 ("::ffff:1.2.3.4") counts as IPv4.
 */
export function netKey(ip: string): string {
  const v4 = ip.match(/^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/i);
  if (v4) return v4[1];
  if (!ip.includes(':')) return ip;
  const [head, tail = ''] = ip.toLowerCase().split('%')[0].split('::');
  const h = head ? head.split(':') : [];
  const t = tail ? tail.split(':') : [];
  const groups = ip.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h;
  return `${groups.slice(0, 4).map((g) => (parseInt(g || '0', 16) || 0).toString(16)).join(':')}::/64`;
}
