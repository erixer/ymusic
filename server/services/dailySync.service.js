import { DAILY_REFRESH_MS } from "./youtube.service.js";

const DEFAULT_DAILY_REGION = "ID";
const DEFAULT_DAILY_SEED = "popular music Indonesia official audio";

/**
 * Runs a daily sync of YouTube trending and recommendations into the database.
 * Checks DB age first (24h TTL): if already updated today, skips YouTube API completely.
 * When refreshing, only brand-new `video_id` tracks are inserted (zero duplicates).
 * @param {{
 *   youtubeService: import("./youtube.service.js").YouTubeService,
 *   logger: ReturnType<typeof import("../utils/logger.js").createLogger>,
 *   intervalMs?: number
 * }} deps
 */
export function startDailyCatalogSync({ youtubeService, logger, intervalMs = DAILY_REFRESH_MS }) {
  async function runDailySync() {
    try {
      const trending = await youtubeService.getTrending({ region: DEFAULT_DAILY_REGION });
      const recommend = await youtubeService.getRecommendations({ seed: DEFAULT_DAILY_SEED });

      logger.info("Daily YouTube catalog sync check completed", {
        trendingSource: trending.source || "cache",
        trendingCount: trending.items.length,
        trendingInserted: /** @type {any} */ (trending).insertedTracks ?? 0,
        trendingSkipped: /** @type {any} */ (trending).skippedTracks ?? 0,
        recommendSource: recommend.source || "cache",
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

  // Recurring daily sync every 24 hours
  const intervalTimer = setInterval(runDailySync, intervalMs);
  intervalTimer.unref?.();

  return {
    runNow: runDailySync,
    stop() {
      clearTimeout(startupTimer);
      clearInterval(intervalTimer);
    }
  };
}
