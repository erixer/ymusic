import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { auditEventBodySchema } from "../validators/audit.validator.js";

/**
 * @param {{
 *   controller: ReturnType<typeof import("../controllers/audit.controller.js").createAuditController>,
 *   optionalAuth: import("express").RequestHandler,
 *   requireAuth: import("express").RequestHandler,
 *   auditRateLimiter: import("express").RequestHandler
 * }} deps
 */
export function createAuditRoutes({ controller, optionalAuth, requireAuth, auditRateLimiter }) {
  const router = Router();
  router.post(
    "/",
    auditRateLimiter,
    optionalAuth,
    validate({ body: auditEventBodySchema }),
    controller.ingest
  );
  router.get("/me", requireAuth, controller.listMine);
  return router;
}
