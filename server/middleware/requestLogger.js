/**
 * Creates structured HTTP request logging middleware (application log stream).
 * Never logs Authorization headers, cookies, or query secrets.
 * @param {ReturnType<typeof import("../utils/logger.js").createLogger>} logger
 */
export function createRequestLogger(logger) {
  /**
   * @param {import("express").Request} req
   * @param {import("express").Response} res
   * @param {import("express").NextFunction} next
   */
  return function requestLogger(req, res, next) {
    res.on("finish", () => {
      const ctx = /** @type {any} */ (req).context || {};
      const durationMs = ctx.startTime ? Date.now() - ctx.startTime : undefined;
      const user = /** @type {any} */ (req).user;

      const meta = {
        requestId: ctx.requestId,
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs,
        actorUserId: user?.id || null
      };

      if (res.statusCode >= 500) {
        logger.error("HTTP request failed", meta);
      } else if (res.statusCode >= 400) {
        logger.warn("HTTP request client error", meta);
      } else {
        logger.info("HTTP request completed", meta);
      }
    });

    next();
  };
}
