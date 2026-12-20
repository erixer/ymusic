import { describe, expect, it } from "vitest";
import {
  addTrackToPlaylist,
  createPlaylistItem,
  deletePlaylistItem,
  enqueueTrack,
  pickRandomTrack,
  recordRecentlyPlayed,
  removeQueueTrack,
  removeTrackFromPlaylist,
  selectNextTrack,
  toggleFavoriteTrack,
  toggleTrackInPlaylist
} from "../../src/services/library.service.js";

const trackA = {
  id: "jfKfPfyJRdk",
  title: "Lofi Beats",
  channelTitle: "Lofi Girl",
  thumbnail: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg"
};

const trackB = {
  id: "5qap5aO4i9A",
  title: "Study Vibes",
  channelTitle: "Lofi Girl",
  thumbnail: "https://i.ytimg.com/vi/5qap5aO4i9A/hqdefault.jpg"
};

describe("library.service", () => {
  it("creates and deletes playlists immutably", () => {
    const { playlists, created } = createPlaylistItem([], "  Focus Flow  ");
    expect(created.name).toBe("Focus Flow");
    expect(playlists).toHaveLength(1);

    const afterDelete = deletePlaylistItem(playlists, created.id);
    expect(afterDelete).toHaveLength(0);
    expect(playlists).toHaveLength(1);
  });

  it("rejects empty or overly long playlist names", () => {
    expect(() => createPlaylistItem([], "   ")).toThrow();
    expect(() => createPlaylistItem([], "a".repeat(81))).toThrow();
  });

  it("adds and removes tracks in a playlist without duplicates", () => {
    const { playlists, created } = createPlaylistItem([], "Chill");
    const withA = addTrackToPlaylist(playlists, created.id, trackA);
    const withDuplicateA = addTrackToPlaylist(withA, created.id, trackA);
    expect(withDuplicateA[0].tracks).toHaveLength(1);

    const afterRemove = removeTrackFromPlaylist(withDuplicateA, created.id, trackA.id);
    expect(afterRemove[0].tracks).toHaveLength(0);
  });

  it("toggles favorites cleanly", () => {
    const first = toggleFavoriteTrack([], trackA);
    expect(first.added).toBe(true);
    expect(first.favorites).toHaveLength(1);

    const second = toggleFavoriteTrack(first.favorites, trackA);
    expect(second.added).toBe(false);
    expect(second.favorites).toHaveLength(0);
  });

  it("manages queue enqueue, remove, sequential next, and shuffle next", () => {
    let q = enqueueTrack([], trackA);
    q = enqueueTrack(q, trackA); // deduplicated
    q = enqueueTrack(q, trackB);
    expect(q).toHaveLength(2);

    const seq = selectNextTrack(q, false);
    expect(seq.next?.id).toBe(trackA.id);
    expect(seq.remaining).toHaveLength(1);

    const shuf = selectNextTrack(q, true, () => 0.99);
    expect(shuf.next?.id).toBe(trackB.id);
    expect(shuf.remaining).toHaveLength(1);

    expect(removeQueueTrack(q, 0)).toHaveLength(1);
    expect(selectNextTrack([], false)).toEqual({ next: null, remaining: [] });
  });

  it("records recently played tracks deduplicated at top and toggles playlist membership", () => {
    let recent = recordRecentlyPlayed([], trackA);
    recent = recordRecentlyPlayed(recent, trackB);
    recent = recordRecentlyPlayed(recent, trackA);
    expect(recent.map((t) => t.id)).toEqual([trackA.id, trackB.id]);

    const { playlists, created } = createPlaylistItem([], "Road Trip");
    const added = toggleTrackInPlaylist(playlists, created.id, trackA);
    expect(added.added).toBe(true);
    expect(added.playlists[0].tracks).toHaveLength(1);

    const removed = toggleTrackInPlaylist(added.playlists, created.id, trackA);
    expect(removed.added).toBe(false);
    expect(removed.playlists[0].tracks).toHaveLength(0);
  });

  it("picks a random next track avoiding the currently playing track", () => {
    const picked = pickRandomTrack([trackA, trackB], trackA.id, () => 0);
    expect(picked?.id).toBe(trackB.id);
    expect(pickRandomTrack([], trackA.id)).toBeNull();
  });
});
