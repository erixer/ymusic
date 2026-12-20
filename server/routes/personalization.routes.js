import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { playEventBodySchema } from "../validators/personalization.validator.js";

/**
 * Protected routes for per-user listening history and personalized recommendations.
 * @param {{
 *   controller: ReturnType<typeof import("../controllers/personalization.controller.js").createPersonalizationController>,
 *   requireAuth: import("express").RequestHandler
 * }} deps
 */
export function createPersonalizationRoutes({ controller, requireAuth }) {
  const router = Router();
  router.post("/history/play", requireAuth, validate({ body: playEventBodySchema }), controller.recordPlay);
  router.get("/recommend/personalized", requireAuth, controller.getPersonalizedRecommendations);
  return router;
}
