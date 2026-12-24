import type { RequestHandler } from 'express';

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/** Seam for a shared store: a Redis version (ZSET or INCR + EXPIRE) can replace the in-memory one unchanged. */
export interface RateLimiter {
  hit(key: string): Promise<RateLimitResult>;
}

/**
 * Sliding window kept in this process. It stands in for the optional Redis limiter of slide 37:
 * counts are lost on restart and are not shared between instances.
 */
export function createMemoryRateLimiter(
  { limit, windowMs }: { limit: number; windowMs: number },
  now: () => number = Date.now,
): RateLimiter {
  const hits = new Map<string, number[]>();
  let nextSweep = 0;

  return {
    async hit(key) {
      const time = now();
      const isRecent = (at: number) => at > time - windowMs;
      if (time >= nextSweep) {
        // Forget idle keys, so memory does not grow with every user ever seen.
        for (const [other, times] of hits) if (!times.some(isRecent)) hits.delete(other);
        nextSweep = time + windowMs;
      }
      const recent = (hits.get(key) ?? []).filter(isRecent);
      const oldest = recent[0];
      if (recent.length >= limit && oldest !== undefined) {
        hits.set(key, recent);
        return { allowed: false, retryAfterSeconds: Math.ceil((oldest + windowMs - time) / 1000) };
      }
      recent.push(time);
      hits.set(key, recent);
      return { allowed: true, retryAfterSeconds: 0 };
    },
  };
}

/** Limits by user, so it must run after the auth guard. */
export function rateLimitByUser(limiter: RateLimiter): RequestHandler {
  return async (req, res, next) => {
    const { allowed, retryAfterSeconds } = await limiter.hit(req.user?.uid ?? 'anonymous');
    if (allowed) return next();
    res.setHeader('Retry-After', String(retryAfterSeconds));
    res.status(429).json({ error: `Too many uploads. Try again in ${retryAfterSeconds} s.` });
  };
}
