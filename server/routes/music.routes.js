import { Router } from "express";
import { validate } from "../middleware/validate.js";
import {
  searchQuerySchema,
  trendingQuerySchema,
  recommendQuerySchema,
  saveTrackBodySchema,
  trackIdParamsSchema
} from "../validators/music.validator.js";
import { lyricsQuerySchema } from "../validators/lyrics.validator.js";

/**
 * @param {{
 *   controller: ReturnType<typeof import("../controllers/music.controller.js").createMusicController>,
 *   lyricsController?: ReturnType<typeof import("../controllers/lyrics.controller.js").createLyricsController>,
 *   albumController?: ReturnType<typeof import("../controllers/album.controller.js").createAlbumController>,
 *   optionalAuth: import("express").RequestHandler
 * }} deps
 */
export function createMusicRoutes({ controller, lyricsController, albumController, optionalAuth }) {
  const router = Router();
  router.get("/search", optionalAuth, validate({ query: searchQuerySchema }), controller.search);
  router.get("/trending", optionalAuth, validate({ query: trendingQuerySchema }), controller.trending);
  router.get("/recommend", optionalAuth, validate({ query: recommendQuerySchema }), controller.recommend);
  router.get(
    "/tracks/:id",
    optionalAuth,
    validate({ params: trackIdParamsSchema }),
    controller.getTrackById
  );
  router.post(
    "/tracks/save",
    optionalAuth,
    validate({ body: saveTrackBodySchema }),
    controller.saveTrack
  );
  if (lyricsController) {
    router.get("/lyrics", optionalAuth, validate({ query: lyricsQuerySchema }), lyricsController.getLyrics);
  }
  if (albumController) {
    router.get("/albums", optionalAuth, albumController.listAlbums);
  }
  return router;
}
