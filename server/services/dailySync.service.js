const DEFAULT_DAILY_REGION = "ID";
const DEFAULT_DAILY_SEED = "popular music Indonesia official audio";
const DEFAULT_CHECK_INTERVAL_MS = 60 * 60 * 1000; // Check DB freshness every 1 hour; only calls YouTube once per 24h

/**
 * Runs a daily sync of YouTube trending and recommendations into the database.
 * Checks DB `updated_at` directly (`skipMemoryCache: true`) every hour against the 24h TTL:
 * - Within 24h: 0 calls to YouTube API (served from DB).
 * - After 24h: fetches latest trending & recommendations from YouTube, skips existing `video_id`s,
 *   and inserts only brand-new tracks into the database.
 * @param {{
 *   youtubeService: import("./youtube.service.js").YouTubeService,
 *   logger: ReturnType<typeof import("../utils/logger.js").createLogger>,
 *   checkIntervalMs?: number
 * }} deps
 */
export function startDailyCatalogSync({
  youtubeService,
  logger,
  checkIntervalMs = DEFAULT_CHECK_INTERVAL_MS
}) {
  async function runDailySync() {
    try {
      const trending = await youtubeService.getTrending({
        region: DEFAULT_DAILY_REGION,
        skipMemoryCache: true
      });
      const recommend = await youtubeService.getRecommendations({
        seed: DEFAULT_DAILY_SEED,
        skipMemoryCache: true
      });

      logger.info("Daily YouTube catalog sync check completed", {
        trendingSource: trending.source || "database",
        trendingCount: trending.items.length,
        trendingInserted: /** @type {any} */ (trending).insertedTracks ?? 0,
        trendingSkipped: /** @type {any} */ (trending).skippedTracks ?? 0,
        recommendSource: recommend.source || "database",
        recommendCount: recommend.items.length,
        recommendInserted: /** @type {any} */ (recommend).insertedTracks ?? 0,
        recommendSkipped: /** @type {any} */ (recommend).skippedTracks ?? 0
      });
    } catch (err) {
      logger.warn("Daily YouTube catalog sync skipped or failed", {
        error: err?.message
      });
    }
  }

  // Initial check shortly after server startup (non-blocking)
  const startupTimer = setTimeout(runDailySync, 3000);
  startupTimer.unref?.();

  // Hourly freshness check against 24h DB TTL
  const intervalTimer = setInterval(runDailySync, checkIntervalMs);
  intervalTimer.unref?.();

  return {
    runNow: runDailySync,
    stop() {
      clearTimeout(startupTimer);
      clearInterval(intervalTimer);
    }
  };
}
