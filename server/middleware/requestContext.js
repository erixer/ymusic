import crypto from "node:crypto";
import { sanitizeText } from "../utils/sanitize.js";

const REQUEST_ID_PATTERN = /^[a-zA-Z0-9_-]{8,64}$/;

/**
 * Attaches a per-request correlation context (`req.context`) and sets `X-Request-Id`.
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export function requestContext(req, res, next) {
  const incoming = req.header("x-request-id");
  const requestId =
    incoming && REQUEST_ID_PATTERN.test(incoming) ? incoming : crypto.randomUUID();

  /** @type {any} */ (req).context = {
    requestId,
    startTime: Date.now(),
    ip: req.ip || req.socket?.remoteAddress || null,
    userAgent: sanitizeText(req.header("user-agent") || "", 300) || null
  };

  res.setHeader("X-Request-Id", requestId);
  next();
}
