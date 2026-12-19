/**
 * Music discovery route controllers (search, trending, recommendations).
 * @param {{ youtubeService: import("../services/youtube.service.js").YouTubeService, auditService: import("../services/audit.service.js").AuditService }} deps
 */
export function createMusicController({ youtubeService, auditService }) {
  /**
   * @param {import("express").Request} req
   * @param {import("express").Response} res
   * @param {import("express").NextFunction} next
   */
  async function search(req, res, next) {
    try {
      const { q, pageToken } = /** @type {any} */ (req).validated.query;
      const result = await youtubeService.search({ q, pageToken });
      auditService.record({
        action: "music.search",
        resourceType: "youtube_catalog",
        resourceId: null,
        status: "success",
        req,
        metadata: { queryLength: q.length, resultCount: result.items.length, cached: Boolean(result.cached) }
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * @param {import("express").Request} req
   * @param {import("express").Response} res
   * @param {import("express").NextFunction} next
   */
  async function trending(req, res, next) {
    try {
      const { region } = /** @type {any} */ (req).validated.query;
      const result = await youtubeService.getTrending({ region });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * @param {import("express").Request} req
   * @param {import("express").Response} res
   * @param {import("express").NextFunction} next
   */
  async function recommend(req, res, next) {
    try {
      const { seed } = /** @type {any} */ (req).validated.query;
      const result = await youtubeService.getRecommendations({ seed });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  return { search, trending, recommend };
}
