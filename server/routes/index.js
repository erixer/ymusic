import { Router } from "express";
import { createMusicRoutes } from "./music.routes.js";
import { createAuditRoutes } from "./audit.routes.js";
import { createHealthRoutes } from "./health.routes.js";

/**
 * Mounts all API sub-routers under `/api`.
 * @param {{
 *   musicController: ReturnType<typeof import("../controllers/music.controller.js").createMusicController>,
 *   auditController: ReturnType<typeof import("../controllers/audit.controller.js").createAuditController>,
 *   healthController: ReturnType<typeof import("../controllers/health.controller.js").createHealthController>,
 *   optionalAuth: import("express").RequestHandler,
 *   requireAuth: import("express").RequestHandler,
 *   apiRateLimiter: import("express").RequestHandler,
 *   auditRateLimiter: import("express").RequestHandler
 * }} deps
 */
export function createApiRouter({
  musicController,
  auditController,
  healthController,
  optionalAuth,
  requireAuth,
  apiRateLimiter,
  auditRateLimiter
}) {
  const router = Router();

  router.use("/", createHealthRoutes({ controller: healthController }));
  router.use(
    "/audit",
    createAuditRoutes({ controller: auditController, optionalAuth, requireAuth, auditRateLimiter })
  );
  router.use("/", apiRateLimiter, createMusicRoutes({ controller: musicController, optionalAuth }));

  return router;
}
