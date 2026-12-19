import { Router } from "express";

/**
 * @param {{ controller: ReturnType<typeof import("../controllers/health.controller.js").createHealthController> }} deps
 */
export function createHealthRoutes({ controller }) {
  const router = Router();
  router.get("/health", controller.health);
  return router;
}
