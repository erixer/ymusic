import { AppError } from "../utils/errors.js";

/**
 * Centralized Express error handler.
 * Produces safe, consistent JSON responses and hides internal stack traces in production.
 * @param {{ logger: ReturnType<typeof import("../utils/logger.js").createLogger>, auditService?: { record: Function }, isProduction: boolean }} options
 */
export function createErrorHandler({ logger, auditService, isProduction }) {
  /**
   * @param {any} err
   * @param {import("express").Request} req
   * @param {import("express").Response} res
   * @param {import("express").NextFunction} _next
   */
  return function errorHandler(err, req, res, _next) {
    const ctx = /** @type {any} */ (req).context || {};
    const requestId = ctx.requestId;

    // Handle malformed JSON bodies from express.json()
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({
        error: "Malformed JSON request payload",
        code: "INVALID_JSON",
        requestId
      });
    }

    if (err?.type === "entity.too.large") {
      return res.status(413).json({
        error: "Request payload exceeds maximum allowed size",
        code: "PAYLOAD_TOO_LARGE",
        requestId
      });
    }

    const isKnownAppError = err instanceof AppError;
    const status = isKnownAppError ? err.status : Number(err?.status) || 500;
    const code = isKnownAppError ? err.code : status >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR";

    logger.error("Unhandled request error", {
      requestId,
      method: req.method,
      path: req.path,
      status,
      code,
      errorName: err?.name || "Error",
      errorMessage: err?.message || "Unknown error"
    });

    if (status >= 500) {
      auditService?.record({
        action: "system.api_error",
        resourceType: "api",
        resourceId: req.path,
        status: "error",
        req,
        metadata: { code, status }
      });
    }

    const safeMessage =
      status >= 500 && isProduction
        ? "Internal server error"
        : isKnownAppError
          ? err.message
          : status >= 500
            ? "Internal server error"
            : err?.message || "Request failed";

    /** @type {Record<string, unknown>} */
    const body = {
      error: safeMessage,
      code,
      requestId
    };

    if (isKnownAppError && err.details) {
      body.details = err.details;
    }

    return res.status(status).json(body);
  };
}
