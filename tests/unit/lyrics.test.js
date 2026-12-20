import { describe, expect, it, vi } from "vitest";
import { formatTime, getActiveLyricIndex, parseLrc } from "../../src/utils/lyrics.js";
import { LyricsService, parseTrackMetadata } from "../../server/services/lyrics.service.js";
import { LyricsRepository } from "../../server/repositories/lyrics.repository.js";
import { CacheService } from "../../server/services/cache.service.js";

describe("lyrics utilities and metadata parser", () => {
  it("formats durations cleanly into mm:ss and h:mm:ss", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(65)).toBe("1:05");
    expect(formatTime(3661)).toBe("1:01:01");
    expect(formatTime(-5)).toBe("0:00");
  });

  it("parses synced LRC timestamps and computes active line index", () => {
    const lrc = `[00:10.00] First line\n[00:20.50] Second line\n[00:35.00] Third line`;
    const parsed = parseLrc(lrc);
    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toEqual({ time: 10, text: "First line" });
    expect(parsed[1].time).toBeCloseTo(20.5, 2);

    expect(getActiveLyricIndex(parsed, 5)).toBe(-1);
    expect(getActiveLyricIndex(parsed, 12)).toBe(0);
    expect(getActiveLyricIndex(parsed, 21)).toBe(1);
    expect(getActiveLyricIndex(parsed, 40)).toBe(2);
  });

  it("cleans YouTube noise tags and splits Artist - Track Name", () => {
    expect(
      parseTrackMetadata("Tulus - Hati-Hati di Jalan (Official Music Video) [HD]", "TulusVEVO")
    ).toEqual({
      artist: "Tulus",
      trackName: "Hati-Hati di Jalan"
    });

    expect(parseTrackMetadata("Sial (Official Audio)", "Mahalini - Topic")).toEqual({
      artist: "Mahalini",
      trackName: "Sial"
    });
  });

  it("persists lyrics by videoId in LyricsRepository and serves from DB without re-fetching LRCLIB", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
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

    const lyricsRepo = new LyricsRepository({ persistFilePath: null });
    const service1 = new LyricsService({
      cache: new CacheService(),
      lyricsRepository: lyricsRepo,
      fetchImpl: fetchMock
    });

    // 1) Auto-prefetch for newly added track fetches once and saves in DB
    const count = await service1.prefetchLyricsForTracks([
      { id: "jfKfPfyJRdk", title: "Tulus - Hati-Hati di Jalan", channelTitle: "Tulus" }
    ]);
    expect(count).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(lyricsRepo.getCount()).toBe(1);

    // 2) Fresh service (simulating server restart) reads directly from DB with 0 LRCLIB calls
    const service2 = new LyricsService({
      cache: new CacheService(),
      lyricsRepository: lyricsRepo,
      fetchImpl: fetchMock
    });
    const fromDb = await service2.getLyrics({
      videoId: "jfKfPfyJRdk",
      title: "Tulus - Hati-Hati di Jalan",
      artist: "Tulus"
    });
    expect(fromDb.source).toBe("database");
    expect(fromDb.cached).toBe(true);
    expect(fromDb.syncedLyrics).toContain("Perjalanan membawamu");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
