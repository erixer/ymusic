/**
 * Protected personalization controllers (`POST /api/history/play`, `GET /api/recommend/personalized`).
 * User identity is strictly derived from verified JWT (`req.user.id`), never from request payloads.
 * @param {{ personalizationService: import("../services/personalization.service.js").PersonalizationService }} deps
 */
export function createPersonalizationController({ personalizationService }) {
  /**
   * @param {import("express").Request} req
   * @param {import("express").Response} res
   * @param {import("express").NextFunction} next
   */
  async function recordPlay(req, res, next) {
    try {
      const userId = /** @type {any} */ (req).user.id;
      const track = /** @type {any} */ (req).validated.body;
      const result = await personalizationService.recordPlay(userId, track);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * @param {import("express").Request} req
   * @param {import("express").Response} res
   * @param {import("express").NextFunction} next
   */
  async function getPersonalizedRecommendations(req, res, next) {
    try {
      const userId = /** @type {any} */ (req).user.id;
      const result = await personalizationService.getRecommendationsForUser(userId, 12);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  return { recordPlay, getPersonalizedRecommendations };
}
