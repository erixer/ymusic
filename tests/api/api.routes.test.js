import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../server/app.js";
import { loadEnv } from "../../server/config/env.js";
import { buildTrackShareUrl, extractSharedTrackId } from "../../src/utils/share.js";

function createTestApp(overrides = {}) {
  const envOverride = loadEnv({
    NODE_ENV: "test",
    YOUTUBE_API_KEY: "test-youtube-key-12345",
    CLIENT_ORIGIN: "http://localhost:5173",
    LOG_LEVEL: "silent",
    ...overrides.env
  });

  const defaultFetch = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({
      items: [
        {
          id: { videoId: "jfKfPfyJRdk" },
          snippet: {
            title: "Lofi Hip Hop Radio",
            channelTitle: "Lofi Girl",
            description: "Beats to study to",
            thumbnails: { high: { url: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg" } },
            publishedAt: "2022-07-12T00:00:00Z"
          }
        }
      ],
      nextPageToken: "NEXT123"
    })
  });

  return {
    fetchMock: overrides.fetchImpl || defaultFetch,
    ...createApp({
      envOverride,
      fetchImpl: overrides.fetchImpl || defaultFetch,
      verifyToken: overrides.verifyToken ?? null
    })
  };
}

describe("Backend API routes", () => {
  it("GET /api/health returns healthy status and X-Request-Id header", async () => {
    const { app } = createTestApp();
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.services.youtubeConfigured).toBe(true);
    expect(res.headers["x-request-id"]).toBeTruthy();
  });

  it("GET /api/search validates input, fetches YouTube results, and caches subsequent calls", async () => {
    const { app, fetchMock } = createTestApp();

    const bad = await request(app).get("/api/search?q=a");
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe("VALIDATION_ERROR");

    const first = await request(app).get("/api/search?q=lofi");
    expect(first.status).toBe(200);
    expect(first.body.items).toHaveLength(1);
    expect(first.body.items[0].id).toBe("jfKfPfyJRdk");
    expect(first.body.nextPageToken).toBe("NEXT123");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = await request(app).get("/api/search?q=lofi");
    expect(second.status).toBe(200);
    expect(second.body.cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("GET /api/trending validates region code and filters non-embeddable videos", async () => {
    const trendingFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        items: [
          {
            id: "jfKfPfyJRdk",
            status: { embeddable: true },
            snippet: {
              title: "Embeddable Song",
              channelTitle: "Artist",
              thumbnails: { high: { url: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg" } }
            },
            statistics: { viewCount: "1000" }
          },
          {
            id: "5qap5aO4i9A",
            status: { embeddable: false },
            snippet: { title: "Blocked Song" }
          }
        ]
      })
    });

    const { app } = createTestApp({ fetchImpl: trendingFetch });

    const invalidRegion = await request(app).get("/api/trending?region=INVALID");
    expect(invalidRegion.status).toBe(400);

    const res = await request(app).get("/api/trending?region=ID");
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].id).toBe("jfKfPfyJRdk");
  });

  it("GET /api/recommend returns recommendations", async () => {
    const { app } = createTestApp();
    const res = await request(app).get("/api/recommend?seed=indonesian+pop");
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
  });

  it("GET /api/lyrics validates query, returns synced lyrics, and caches results", async () => {
    const lyricsFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        trackName: "Hati-Hati di Jalan",
        artistName: "Tulus",
        syncedLyrics: "[00:10.00] Perjalanan membawamu",
        plainLyrics: "Perjalanan membawamu",
        instrumental: false
      })
    });

    const { app } = createTestApp({ fetchImpl: lyricsFetch });

    const invalid = await request(app).get("/api/lyrics");
    expect(invalid.status).toBe(400);

    const first = await request(app).get(
      "/api/lyrics?title=Tulus+-+Hati-Hati+di+Jalan+(Official+Video)&artist=TulusVEVO"
    );
    expect(first.status).toBe(200);
    expect(first.body.found).toBe(true);
    expect(first.body.syncedLyrics).toContain("Perjalanan membawamu");
    expect(lyricsFetch).toHaveBeenCalledTimes(1);

    const second = await request(app).get(
      "/api/lyrics?title=Tulus+-+Hati-Hati+di+Jalan+(Official+Video)&artist=TulusVEVO"
    );
    expect(second.status).toBe(200);
    expect(second.body.cached).toBe(true);
    expect(lyricsFetch).toHaveBeenCalledTimes(1);
  });

  it("POST /api/tracks/save validates payload, inserts new track once, and skips duplicates", async () => {
    const { app } = createTestApp();

    const invalid = await request(app).post("/api/tracks/save").send({ id: "bad", title: "" });
    expect(invalid.status).toBe(400);

    const track = {
      id: "9bZkp7q19f0",
      title: "PSY - GANGNAM STYLE",
      channelTitle: "officialpsy",
      thumbnail: "https://i.ytimg.com/vi/9bZkp7q19f0/hqdefault.jpg"
    };

    const first = await request(app).post("/api/tracks/save").send(track);
    expect(first.status).toBe(201);
    expect(first.body).toEqual({ saved: true, existed: false, videoId: "9bZkp7q19f0" });

    const duplicate = await request(app).post("/api/tracks/save").send(track);
    expect(duplicate.status).toBe(200);
    expect(duplicate.body).toEqual({ saved: false, existed: true, videoId: "9bZkp7q19f0" });
  });

  it("GET /api/tracks/:id resolves shared YMusic links from DB and validates video ID", async () => {
    const shareUrl = buildTrackShareUrl("9bZkp7q19f0", "https://ymusic-gamma.vercel.app");
    expect(shareUrl).toBe("https://ymusic-gamma.vercel.app/?track=9bZkp7q19f0");
    expect(shareUrl).not.toContain("youtube.com");
    expect(extractSharedTrackId(shareUrl)).toBe("9bZkp7q19f0");
    expect(extractSharedTrackId("https://ymusic-gamma.vercel.app/track/9bZkp7q19f0")).toBe(
      "9bZkp7q19f0"
    );
    expect(extractSharedTrackId("https://ymusic-gamma.vercel.app/?track=invalid")).toBeNull();

    const { app } = createTestApp();

    const invalid = await request(app).get("/api/tracks/bad-id");
    expect(invalid.status).toBe(400);

    await request(app).post("/api/tracks/save").send({
      id: "9bZkp7q19f0",
      title: "PSY - GANGNAM STYLE",
      channelTitle: "officialpsy",
      thumbnail: "https://i.ytimg.com/vi/9bZkp7q19f0/hqdefault.jpg"
    });

    const found = await request(app).get("/api/tracks/9bZkp7q19f0");
    expect(found.status).toBe(200);
    expect(found.body.track.id).toBe("9bZkp7q19f0");
    expect(found.body.track.title).toBe("PSY - GANGNAM STYLE");
    expect(found.body.source).toBe("database");
  });
});
