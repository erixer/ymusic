import { Router } from "express";
import { validate } from "../middleware/validate.js";
import {
  searchQuerySchema,
  trendingQuerySchema,
  recommendQuerySchema
} from "../validators/music.validator.js";

/**
 * @param {{ controller: ReturnType<typeof import("../controllers/music.controller.js").createMusicController>, optionalAuth: import("express").RequestHandler }} deps
 */
export function createMusicRoutes({ controller, optionalAuth }) {
  const router = Router();
  router.get("/search", optionalAuth, validate({ query: searchQuerySchema }), controller.search);
  router.get("/trending", optionalAuth, validate({ query: trendingQuerySchema }), controller.trending);
  router.get("/recommend", optionalAuth, validate({ query: recommendQuerySchema }), controller.recommend);
  return router;
}
