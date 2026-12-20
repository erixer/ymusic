import { describe, expect, it, vi } from "vitest";
import { formatTime, getActiveLyricIndex, parseLrc } from "../../src/utils/lyrics.js";
import {
  LyricsService,
  parseTrackMetadata,
  pickBestLyricsMatch
} from "../../server/services/lyrics.service.js";
import { LyricsRepository } from "../../server/repositories/lyrics.repository.js";
import { CacheService } from "../../server/services/cache.service.js";

describe("lyrics vocal sync precision, LRC parser, and duration matching", () => {
  it("formats durations cleanly into mm:ss and h:mm:ss", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(65)).toBe("1:05");
    expect(formatTime(3661)).toBe("1:01:01");
    expect(formatTime(-5)).toBe("0:00");
  });

  it("matches vocal timestamps with millisecond precision and zero early-jump miss", () => {
    const lrc = `[00:10.00] First vocal line\n[00:20.50] Second vocal line\n[00:35.00] Third vocal line`;
    const parsed = parseLrc(lrc);
    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toEqual({ time: 10, text: "First vocal line", isBreak: false });
    expect(parsed[1].time).toBe(20.5);

    // Millisecond boundary verification: no premature jump before exact vocal start
    expect(getActiveLyricIndex(parsed, 9.999)).toBe(-1);
    expect(getActiveLyricIndex(parsed, 10.0)).toBe(0);
    expect(getActiveLyricIndex(parsed, 20.499)).toBe(0);
    expect(getActiveLyricIndex(parsed, 20.5)).toBe(1);
    expect(getActiveLyricIndex(parsed, 34.999)).toBe(1);
    expect(getActiveLyricIndex(parsed, 35.0)).toBe(2);
  });

  it("expands multi-timestamp chorus lines, applies [offset:ms], and clears during instrumental breaks", () => {
    const lrc = [
      "[offset:+500]",
      "[00:10.50][01:00.50] Repeated chorus",
      "[00:25.50]",
      "[00:40.50] Verse two"
    ].join("\n");

    const parsed = parseLrc(lrc);
    // Offset +500ms shifts all timestamps 0.5s earlier: 10.0, 25.0 (break), 40.0, 60.0
    expect(parsed.map((l) => l.time)).toEqual([10, 25, 40, 60]);
    expect(parsed[0].text).toBe("Repeated chorus");
    expect(parsed[1].isBreak).toBe(true);
    expect(parsed[3].text).toBe("Repeated chorus");

    expect(getActiveLyricIndex(parsed, 10.0)).toBe(0);
    // During instrumental break at 25s..39.999s, active index clears to -1
    expect(getActiveLyricIndex(parsed, 26.0)).toBe(-1);
    expect(getActiveLyricIndex(parsed, 40.0)).toBe(2);
    expect(getActiveLyricIndex(parsed, 60.0)).toBe(3);
  });

  it("applies per-track user syncOffset accurately for YouTube MV intro differences", () => {
    const parsed = parseLrc(`[00:10.00] Line A\n[00:15.00] Line B`);
    // At t=14.6s with 0s offset -> Line A
    expect(getActiveLyricIndex(parsed, 14.6, 0)).toBe(0);
    // Advancing lyrics by +0.5s -> effective 15.1s -> Line B
    expect(getActiveLyricIndex(parsed, 14.6, 0.5)).toBe(1);
    // Delaying lyrics by -0.5s at t=15.2s -> effective 14.7s -> Line A
    expect(getActiveLyricIndex(parsed, 15.2, -0.5)).toBe(0);
  });

  it("picks the LRCLIB synced match closest to the YouTube video duration", () => {
    const candidates = [
      { id: 1, duration: 180, syncedLyrics: "[00:05.00] Short radio edit" },
      { id: 2, duration: 242, syncedLyrics: "[00:12.00] Exact album version" },
      { id: 3, duration: 320, plainLyrics: "Plain live version" }
    ];

    const best = pickBestLyricsMatch(candidates, 240);
    expect(best?.id).toBe(2);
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

    const count = await service1.prefetchLyricsForTracks([
      { id: "jfKfPfyJRdk", title: "Tulus - Hati-Hati di Jalan", channelTitle: "Tulus" }
    ]);
    expect(count).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(lyricsRepo.getCount()).toBe(1);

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
