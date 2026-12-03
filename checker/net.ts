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
