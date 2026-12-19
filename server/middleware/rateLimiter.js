import rateLimit from "express-rate-limit";

/**
 * Creates a standardized API rate limiter.
 * @param {{ windowMs: number, limit: number }} options
 */
export function createRateLimiter({ windowMs, limit }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler(req, res) {
      const requestId = /** @type {any} */ (req).context?.requestId;
      res.status(429).json({
        error: "Too many requests. Please try again later.",
        code: "RATE_LIMIT_EXCEEDED",
        requestId
      });
    }
  });
}
