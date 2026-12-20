import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { useMediaSession } from "../../src/hooks/useMediaSession.js";

function MediaSessionHarness(props) {
  useMediaSession(props);
  return null;
}

describe("useMediaSession (lock-screen & background media controls)", () => {
  it("registers MediaMetadata, playbackState, positionState, and lock-screen action handlers", () => {
    /** @type {Record<string, Function | null>} */
    const actionMap = {};
    const setPositionState = vi.fn();
    const setActionHandler = vi.fn((action, fn) => {
      actionMap[action] = fn;
    });

    const mockMediaSession = {
      metadata: null,
      playbackState: "none",
      setActionHandler,
      setPositionState
    };

    const originalMediaSession = navigator.mediaSession;
    const originalMediaMetadata = globalThis.MediaMetadata;

    Object.defineProperty(navigator, "mediaSession", {
      configurable: true,
      value: mockMediaSession
    });
    /** @type {any} */ (globalThis).MediaMetadata = class {
      constructor(init) {
        Object.assign(this, init);
      }
    };

    const onPlay = vi.fn();
    const onPause = vi.fn();
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    const onSeek = vi.fn();

    const { unmount } = render(
      <MediaSessionHarness
        track={{
          id: "jfKfPfyJRdk",
          title: "Lofi Hip Hop Radio",
          channelTitle: "Lofi Girl",
          thumbnail: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg"
        }}
        albumTitle="Chill Mix"
        playing
        currentTime={42}
        duration={210}
        playbackRate={1}
        onPlay={onPlay}
        onPause={onPause}
        onPrevious={onPrevious}
        onNext={onNext}
        onSeek={onSeek}
      />
    );

    expect(mockMediaSession.metadata).toMatchObject({
      title: "Lofi Hip Hop Radio",
      artist: "Lofi Girl",
      album: "Chill Mix"
    });
    expect(mockMediaSession.playbackState).toBe("playing");
    expect(setPositionState).toHaveBeenCalledWith({
      duration: 210,
      playbackRate: 1,
      position: 42
    });

    actionMap.play?.();
    actionMap.pause?.();
    actionMap.nexttrack?.();
    actionMap.previoustrack?.();
    actionMap.seekto?.({ seekTime: 95 });

    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(onPause).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onSeek).toHaveBeenCalledWith(95);

    unmount();
    expect(actionMap.play).toBeNull();

    Object.defineProperty(navigator, "mediaSession", {
      configurable: true,
      value: originalMediaSession
    });
    globalThis.MediaMetadata = originalMediaMetadata;
  });
});
