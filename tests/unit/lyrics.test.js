import { describe, expect, it } from "vitest";
import { formatTime, getActiveLyricIndex, parseLrc } from "../../src/utils/lyrics.js";
import { parseTrackMetadata } from "../../server/services/lyrics.service.js";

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
});
