import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { CatalogRepository } from "../../server/repositories/catalog.repository.js";
import { CacheService } from "../../server/services/cache.service.js";
import { YouTubeService } from "../../server/services/youtube.service.js";

describe("CatalogRepository & DB-first YouTubeService", () => {
  it("fetches once from YouTube, persists to DB, and serves from DB after memory cache clear without calling YouTube again", async () => {
    const tmpFile = path.join(os.tmpdir(), `mf-catalog-test-${Date.now()}.json`);
    try {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          items: [
            {
              id: { videoId: "jfKfPfyJRdk" },
              snippet: {
                title: "Lofi Beats",
                channelTitle: "Lofi Girl",
                thumbnails: { high: { url: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg" } }
              }
            },
            // Duplicate videoId in upstream response must be deduplicated
            {
              id: { videoId: "jfKfPfyJRdk" },
              snippet: {
                title: "Lofi Beats Duplicate",
                channelTitle: "Lofi Girl",
                thumbnails: { high: { url: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg" } }
              }
            }
          ],
          nextPageToken: "PAGE2"
        })
      });

      const repo1 = new CatalogRepository({ persistFilePath: tmpFile });
      const cache1 = new CacheService();
      const service1 = new YouTubeService({
        apiKey: "test-key",
        cache: cache1,
        catalogRepository: repo1,
        fetchImpl: fetchMock
      });

      // 1st call: fetches from YouTube API and saves to DB
      const first = await service1.search({ q: "lofi" });
      expect(first.source).toBe("youtube");
      expect(first.items).toHaveLength(1);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(repo1.getStats()).toEqual({ trackCount: 1, queryCount: 1 });

      // Simulate server restart: brand new empty memory cache + new repository reading persisted DB file
      const repo2 = new CatalogRepository({ persistFilePath: tmpFile });
      const cache2 = new CacheService();
      const service2 = new YouTubeService({
        apiKey: "test-key",
        cache: cache2,
        catalogRepository: repo2,
        fetchImpl: fetchMock
      });

      // 2nd call: served from DB, YouTube API is NOT called again!
      const second = await service2.search({ q: "lofi" });
      expect(second.source).toBe("database");
      expect(second.cached).toBe(true);
      expect(second.items).toHaveLength(1);
      expect(second.items[0].id).toBe("jfKfPfyJRdk");
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });

  it("never duplicates tracks when the same video_id appears in different queries", async () => {
    const repo = new CatalogRepository({ persistFilePath: null });
    const track = {
      id: "5qap5aO4i9A",
      title: "Study Radio",
      channelTitle: "Lofi Girl",
      thumbnail: "https://i.ytimg.com/vi/5qap5aO4i9A/hqdefault.jpg",
      url: "https://www.youtube.com/watch?v=5qap5aO4i9A"
    };

    await repo.saveQuery({
      cacheKey: "trending:ID",
      queryType: "trending",
      queryValue: "ID",
      items: [track]
    });

    await repo.saveQuery({
      cacheKey: "search:study:",
      queryType: "search",
      queryValue: "study",
      items: [track]
    });

    // 2 distinct queries stored, but the track is stored ONLY ONCE (zero duplicate tracks)
    expect(repo.getStats()).toEqual({ trackCount: 1, queryCount: 2 });

    const fromSearch = await repo.findQuery("search:study:");
    expect(fromSearch?.items).toHaveLength(1);
    expect(fromSearch?.items[0].id).toBe("5qap5aO4i9A");
  });

  it("serves search directly from youtube_tracks when matching data exists, and falls back to YouTube API when missing", async () => {
    const repo = new CatalogRepository({ persistFilePath: null });
    await repo.saveQuery({
      cacheKey: "trending:ID",
      queryType: "trending",
      queryValue: "ID",
      items: [
        {
          id: "jfKfPfyJRdk",
          title: "Tulus - Hati-Hati di Jalan",
          channelTitle: "Tulus",
          thumbnail: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg",
          url: "https://www.youtube.com/watch?v=jfKfPfyJRdk"
        }
      ]
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        items: [
          {
            id: { videoId: "9bZkp7q19f0" },
            snippet: {
              title: "PSY - GANGNAM STYLE",
              channelTitle: "officialpsy",
              thumbnails: { high: { url: "https://i.ytimg.com/vi/9bZkp7q19f0/hqdefault.jpg" } }
            }
          }
        ]
      })
    });

    const service = new YouTubeService({
      apiKey: "test-key",
      cache: new CacheService(),
      catalogRepository: repo,
      fetchImpl: fetchMock
    });

    // 1) Search for track ALREADY in youtube_tracks (new query never cached before): 0 YouTube calls!
    const foundInDb = await service.search({ q: "Hati-Hati" });
    expect(foundInDb.source).toBe("database");
    expect(foundInDb.items[0].id).toBe("jfKfPfyJRdk");
    expect(fetchMock).toHaveBeenCalledTimes(0);

    // 2) Search for track NOT in DB: automatically fetches from YouTube API & saves to DB!
    const fromYt = await service.search({ q: "Gangnam Style" });
    expect(fromYt.source).toBe("youtube");
    expect(fromYt.items[0].id).toBe("9bZkp7q19f0");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(repo.getStats().trackCount).toBe(2);
  });

  it("refreshes daily trending after 24h TTL while skipping already-stored tracks (zero duplicates)", async () => {
    const repo = new CatalogRepository({ persistFilePath: null });
    // Seed an expired trending entry (2 days old) with track A
    await repo.saveQuery({
      cacheKey: "trending:ID",
      queryType: "trending",
      queryValue: "ID",
      items: [
        {
          id: "jfKfPfyJRdk",
          title: "Existing Track",
          channelTitle: "Artist A",
          thumbnail: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg",
          url: "https://www.youtube.com/watch?v=jfKfPfyJRdk"
        }
      ]
    });
    repo.localDb.queries["trending:ID"].updatedAt = new Date(
      Date.now() - 48 * 60 * 60 * 1000
    ).toISOString();

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        items: [
          {
            id: "jfKfPfyJRdk",
            status: { embeddable: true },
            snippet: { title: "Existing Track", channelTitle: "Artist A" }
          },
          {
            id: "5qap5aO4i9A",
            status: { embeddable: true },
            snippet: { title: "Brand New Track", channelTitle: "Artist B" }
          }
        ]
      })
    });

    const service = new YouTubeService({
      apiKey: "test-key",
      cache: new CacheService(),
      catalogRepository: repo,
      fetchImpl: fetchMock
    });

    const refreshed = await service.getTrending({ region: "ID" });
    expect(refreshed.source).toBe("youtube");
    expect(refreshed.items).toHaveLength(2);
    expect(/** @type {any} */ (refreshed).insertedTracks).toBe(1);
    expect(/** @type {any} */ (refreshed).skippedTracks).toBe(1);
    expect(repo.getStats().trackCount).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
