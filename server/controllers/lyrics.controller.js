/**
 * Lyrics lookup controller (`GET /api/lyrics`).
 * @param {{ lyricsService: import("../services/lyrics.service.js").LyricsService }} deps
 */
export function createLyricsController({ lyricsService }) {
  /**
   * @param {import("express").Request} req
   * @param {import("express").Response} res
   * @param {import("express").NextFunction} next
   */
  async function getLyrics(req, res, next) {
    try {
      const { title, artist, duration } = /** @type {any} */ (req).validated.query;
      const result = await lyricsService.getLyrics({ title, artist, duration });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  return { getLyrics };
}
