/**
 * Extracts the best-effort client IP from request headers.
 * Handles Vercel and common proxy/CDN forwarding headers.
 */
export function extractIp(hdrs: Headers): string {
  const forwarded = hdrs.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }

  return (
    hdrs.get('x-real-ip') ??
    hdrs.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ??
    hdrs.get('cf-connecting-ip') ??
    hdrs.get('fly-client-ip') ??
    hdrs.get('x-client-ip') ??
    'unknown'
  );
}

/**
 * Builds a coarse client fingerprint from IP + User-Agent for rate-limit keying.
 */
export function buildFingerprint(ip: string, userAgent: string): string {
  const raw = `${ip}||${userAgent.slice(0, 200)}`;
  let h = 5381;
  for (let i = 0; i < raw.length; i++) {
    h = (h * 33) ^ raw.charCodeAt(i);
    h = h >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
