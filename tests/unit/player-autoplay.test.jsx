import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { usePlayer } from "../../src/hooks/usePlayer.js";
import YouTubePlayer from "../../src/components/YouTubePlayer.jsx";

const track1 = {
  id: "Ke52dlHPEZc",
  title: "Track One",
  channelTitle: "Artist 1",
  thumbnail: "https://i.ytimg.com/vi/Ke52dlHPEZc/hqdefault.jpg"
};

const track2 = {
  id: "amGTLNYbkX0",
  title: "Track Two",
  channelTitle: "Artist 2",
  thumbnail: "https://i.ytimg.com/vi/amGTLNYbkX0/hqdefault.jpg"
};

const track3 = {
  id: "mBnup_rKd9U",
  title: "Track Three",
  channelTitle: "Artist 3",
  thumbnail: "https://i.ytimg.com/vi/mBnup_rKd9U/hqdefault.jpg"
};

const album = {
  id: "test-album",
  title: "Test Album",
  tracks: [track1, track2, track3]
};

function PlayerHarness() {
  const [queue, setQueue] = useState([]);
  const p = usePlayer({
    queue,
    setQueue,
    catalogPool: [track1, track2, track3]
  });

  return (
    <div>
      <div data-testid="current-track">{p.track?.id || "none"}</div>
      <div data-testid="playing-state">{p.playing ? "playing" : "paused"}</div>
      <button type="button" onClick={() => p.playAlbumTrack(album, track1)}>
        Play Album
      </button>
      <button type="button" onClick={() => p.playTrack(track1)}>
        Play General
      </button>
      <button type="button" onClick={p.nextTrack}>
        Next
      </button>
      <button type="button" onClick={p.previousTrack}>
        Previous
      </button>
      <button type="button" onClick={p.togglePlay}>
        Toggle
      </button>
      {p.track && (
        <YouTubePlayer
          track={p.track}
          playing={p.playing}
          onReady={p.setPlayer}
          onEnded={p.handleTrackEnded}
          onPlayStateChange={p.setPlaying}
        />
      )}
    </div>
  );
}

describe("Next & Previous autoplay reliability with YouTubePlayer", () => {
  /** @type {any} */
  let ytInstance;
  /** @type {any} */
  let ytEvents;

  beforeEach(() => {
    ytInstance = {
      loadVideoById: vi.fn((_videoId) => {
        // Simulate real YouTube IFrame emitting transient PAUSED + CUED during track switch!
        ytEvents?.onStateChange?.({ data: 2, target: ytInstance });
        ytEvents?.onStateChange?.({ data: 5, target: ytInstance });
      }),
      playVideo: vi.fn(),
      pauseVideo: vi.fn(),
      seekTo: vi.fn(),
      setVolume: vi.fn(),
      setPlaybackRate: vi.fn(),
      getCurrentTime: vi.fn(() => 0),
      getDuration: vi.fn(() => 180)
    };

    /** @type {any} */ (window).YT = {
      PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 },
      Player: vi.fn(function MockPlayer(_el, config) {
        ytEvents = config.events;
        queueMicrotask(() => {
          ytEvents.onReady?.({ target: ytInstance });
        });
        return ytInstance;
      })
    };
  });

  it("auto-plays immediately on Next and Previous in Album mode with zero double-load and zero pauseVideo", async () => {
    const user = userEvent.setup();
    render(<PlayerHarness />);

    await user.click(screen.getByRole("button", { name: "Play Album" }));
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId("current-track")).toHaveTextContent(track1.id);
    expect(screen.getByTestId("playing-state")).toHaveTextContent("playing");

    ytInstance.loadVideoById.mockClear();
    ytInstance.playVideo.mockClear();
    ytInstance.pauseVideo.mockClear();

    // Click Next -> must load track2 ONCE, keep playing=true, NEVER call pauseVideo, and call playVideo
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByTestId("current-track")).toHaveTextContent(track2.id);
    expect(screen.getByTestId("playing-state")).toHaveTextContent("playing");
    expect(ytInstance.loadVideoById).toHaveBeenCalledTimes(1);
    expect(ytInstance.loadVideoById).toHaveBeenCalledWith(track2.id);
    expect(ytInstance.playVideo).toHaveBeenCalled();
    expect(ytInstance.pauseVideo).not.toHaveBeenCalled();

    ytInstance.loadVideoById.mockClear();
    ytInstance.playVideo.mockClear();
    ytInstance.pauseVideo.mockClear();

    // Click Previous -> must load track1 ONCE, keep playing=true, NEVER call pauseVideo, and call playVideo
    await user.click(screen.getByRole("button", { name: "Previous" }));
    expect(screen.getByTestId("current-track")).toHaveTextContent(track1.id);
    expect(screen.getByTestId("playing-state")).toHaveTextContent("playing");
    expect(ytInstance.loadVideoById).toHaveBeenCalledTimes(1);
    expect(ytInstance.loadVideoById).toHaveBeenCalledWith(track1.id);
    expect(ytInstance.playVideo).toHaveBeenCalled();
    expect(ytInstance.pauseVideo).not.toHaveBeenCalled();

    // Explicit Toggle Pause -> calls pauseVideo and flips state to paused
    await user.click(screen.getByRole("button", { name: "Toggle" }));
    expect(screen.getByTestId("playing-state")).toHaveTextContent("paused");
    expect(ytInstance.pauseVideo).toHaveBeenCalledTimes(1);
  });

  it("auto-plays random next track and Previous history track in general mode", async () => {
    const user = userEvent.setup();
    render(<PlayerHarness />);

    await user.click(screen.getByRole("button", { name: "Play General" }));
    await act(async () => {
      await Promise.resolve();
    });

    ytInstance.loadVideoById.mockClear();
    ytInstance.playVideo.mockClear();
    ytInstance.pauseVideo.mockClear();

    await user.click(screen.getByRole("button", { name: "Next" }));
    const nextId = screen.getByTestId("current-track").textContent;
    expect(nextId).not.toBe(track1.id);
    expect(screen.getByTestId("playing-state")).toHaveTextContent("playing");
    expect(ytInstance.loadVideoById).toHaveBeenCalledTimes(1);
    expect(ytInstance.playVideo).toHaveBeenCalled();
    expect(ytInstance.pauseVideo).not.toHaveBeenCalled();

    ytInstance.loadVideoById.mockClear();
    ytInstance.playVideo.mockClear();

    await user.click(screen.getByRole("button", { name: "Previous" }));
    expect(screen.getByTestId("current-track")).toHaveTextContent(track1.id);
    expect(screen.getByTestId("playing-state")).toHaveTextContent("playing");
    expect(ytInstance.loadVideoById).toHaveBeenCalledTimes(1);
    expect(ytInstance.playVideo).toHaveBeenCalled();
  });
});
