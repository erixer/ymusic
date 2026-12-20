import { describe, expect, it } from "vitest";
import { rankPersonalizedTracks } from "../../server/services/personalization.service.js";

const catalog = [
  {
    id: "kYUjFR3GZlc",
    title: "DENNY CAKNAN - PUNDHUTNA REMBULAN",
    channelTitle: "DC. PRODUCTION",
    genre: "Dangdut Koplo"
  },
  {
    id: "HtWjEHbl0Q4",
    title: "LANY - Stuck",
    channelTitle: "LANY",
    genre: "Global Pop"
  },
  {
    id: "Ke52dlHPEZc",
    title: "Dunia Yang Nanti",
    channelTitle: "Raim laode",
    genre: "Indonesian Pop"
  }
];

describe("rankPersonalizedTracks personalization engine", () => {
  it("prioritizes most-played tracks, top artists, and user-chosen genres", () => {
    const alice = rankPersonalizedTracks({
      history: [{ ...catalog[0], playCount: 5 }],
      favoriteGenres: ["Dangdut Koplo"],
      catalog
    });

    expect(alice.items[0].id).toBe("kYUjFR3GZlc");
    expect(alice.basis.favoriteGenres).toEqual(["Dangdut Koplo"]);
    expect(alice.basis.totalPlays).toBe(5);

    const bob = rankPersonalizedTracks({
      history: [{ ...catalog[1], playCount: 4 }],
      favoriteGenres: ["Global Pop"],
      catalog
    });

    expect(bob.items[0].id).toBe("HtWjEHbl0Q4");
    expect(bob.basis.favoriteGenres).toEqual(["Global Pop"]);
  });
});
