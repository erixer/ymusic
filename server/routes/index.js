import { Router } from "express";
import { createMusicRoutes } from "./music.routes.js";
import { createAuditRoutes } from "./audit.routes.js";
import { createHealthRoutes } from "./health.routes.js";
import { createAuthRoutes } from "./auth.routes.js";
import { createPersonalizationRoutes } from "./personalization.routes.js";

/**
 * Mounts all API sub-routers under `/api`.
 * @param {{
 *   musicController: ReturnType<typeof import("../controllers/music.controller.js").createMusicController>,
 *   lyricsController?: ReturnType<typeof import("../controllers/lyrics.controller.js").createLyricsController>,
 *   albumController?: ReturnType<typeof import("../controllers/album.controller.js").createAlbumController>,
 *   personalizationController?: ReturnType<typeof import("../controllers/personalization.controller.js").createPersonalizationController>,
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
  lyricsController,
  albumController,
  personalizationController,
  auditController,
  healthController,
  optionalAuth,
  requireAuth,
  apiRateLimiter,
  auditRateLimiter
}) {
  const router = Router();

  router.use("/", createHealthRoutes({ controller: healthController }));
  router.use("/auth", createAuthRoutes({ requireAuth }));
  router.use(
    "/audit",
    createAuditRoutes({ controller: auditController, optionalAuth, requireAuth, auditRateLimiter })
  );
  if (personalizationController) {
    router.use("/", createPersonalizationRoutes({ controller: personalizationController, requireAuth }));
  }
  router.use(
    "/",
    apiRateLimiter,
    createMusicRoutes({ controller: musicController, lyricsController, albumController, optionalAuth })
  );

  return router;
}
