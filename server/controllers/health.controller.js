/**
 * Health check controller. Does not leak secrets or internal configuration.
 * @param {{ hasYouTubeKey: boolean }} deps
 */
export function createHealthController({ hasYouTubeKey }) {
  /**
   * @param {import("express").Request} req
   * @param {import("express").Response} res
   */
  function health(req, res) {
    res.json({
      ok: true,
      status: "healthy",
      timestamp: new Date().toISOString(),
      requestId: /** @type {any} */ (req).context?.requestId,
      services: {
        youtubeConfigured: hasYouTubeKey
      }
    });
  }

  return { health };
}
