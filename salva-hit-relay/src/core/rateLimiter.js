'use strict';

/** Prosty limiter okna stałego: chroni serwer przed zalaniem trafieniami. */
function createRateLimiter(options = {}) {
  const limit = options.limit ?? 60;
  const windowMs = options.windowMs ?? 60000;
  const now = options.now ?? Date.now;
  const maxKeys = options.maxKeys ?? 10000;
  const buckets = new Map();
  let checksSinceSweep = 0;

  function sweep() {
    const current = now();
    for (const [key, bucket] of buckets) {
      if (current - bucket.windowStart >= windowMs) buckets.delete(key);
    }
    checksSinceSweep = 0;
    return buckets.size;
  }

  function check(key) {
    const current = now();
    checksSinceSweep += 1;
    if (checksSinceSweep >= 256) sweep();

    let bucket = buckets.get(key);
    if (!bucket || current - bucket.windowStart >= windowMs) {
      if (!bucket && buckets.size >= maxKeys) {
        sweep();
        if (buckets.size >= maxKeys) {
          return { allowed: false, remaining: 0, retryAfterMs: windowMs };
        }
      }
      bucket = { count: 0, windowStart: current };
      buckets.set(key, bucket);
    }

    if (bucket.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: bucket.windowStart + windowMs - current,
      };
    }

    bucket.count += 1;
    return { allowed: true, remaining: limit - bucket.count, retryAfterMs: 0 };
  }

  function stats() {
    return { trackedKeys: buckets.size, limit, windowMs };
  }

  return { check, sweep, stats };
}

module.exports = { createRateLimiter };
