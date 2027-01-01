import "server-only";

/**
 * A per-caller limit kept in this server instance's memory: at most `perMinute` calls in any minute and `perDay` in
 * any day for one key (an account id or an IP). A brake, not a guarantee: each Vercel instance counts on its own.
 * Returns a check that records the call and says whether it's over the limit.
 */
export function rateLimiter({ perMinute, perDay }: { perMinute: number; perDay: number }): (key: string) => boolean {
  const MINUTE = 60_000;
  const DAY = 24 * 60 * MINUTE;
  const hits = new Map<string, number[]>();
  return (key: string) => {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((t) => now - t < DAY);
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5000) {
      // Bound the map: drop keys with nothing left inside the day.
      for (const [k, v] of Array.from(hits.entries())) if (v.every((t) => now - t >= DAY)) hits.delete(k);
    }
    const lastMinute = recent.filter((t) => now - t < MINUTE).length;
    return lastMinute > perMinute || recent.length > perDay;
  };
}

/** Who is calling, for a rate limit: the first address in x-forwarded-for (Vercel sets it), else "unknown". */
export function callerKey(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
