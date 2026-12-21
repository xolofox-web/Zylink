const WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS) || 60_000;
const MAX = Number(process.env.RATE_LIMIT_MAX) || 30;

const buckets = new Map();

// Cleanup berkala supaya memori tidak bocor
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets.entries()) {
    if (now > bucket.reset) buckets.delete(key);
  }
}, WINDOW_MS).unref();

function rateLimit(req, res, next) {
  const key = req.headers['x-user-id'] || req.ip || 'anon';
  const now = Date.now();
  const bucket = buckets.get(key) || { count: 0, reset: now + WINDOW_MS };

  if (now > bucket.reset) {
    bucket.count = 0;
    bucket.reset = now + WINDOW_MS;
  }

  bucket.count++;
  buckets.set(key, bucket);

  res.setHeader('X-RateLimit-Limit', MAX);
  res.setHeader('X-RateLimit-Remaining', Math.max(0, MAX - bucket.count));

  if (bucket.count > MAX) {
    const retry = Math.ceil((bucket.reset - now) / 1000);
    res.setHeader('Retry-After', retry);
    return res.status(429).json({
      ok: false,
      error: 'rate_limit_exceeded',
      retry_after: retry
    });
  }

  next();
}

module.exports = { rateLimit };