import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PlayerBar from "../../src/features/music-player/PlayerBar.jsx";
import NowPlayingView from "../../src/features/music-player/NowPlayingView.jsx";
import MobileNavbar from "../../src/components/MobileNavbar.jsx";
import AddToPlaylistModal from "../../src/features/playlists/AddToPlaylistModal.jsx";
import { NAV_PAGES } from "../../src/constants/app.constants.js";

const sampleTrack = {
  id: "jfKfPfyJRdk",
  title: "Tulus - Hati-Hati di Jalan",
  channelTitle: "Tulus",
  thumbnail: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg"
};

describe("Player timeline, NowPlayingView lyrics, and MobileNavbar", () => {
  it("PlayerBar renders live timeline timestamps and triggers seek & open lyrics", async () => {
    const user = userEvent.setup();
    const onSeek = vi.fn();
    const onOpenLyrics = vi.fn();
    const onOpenNowPlaying = vi.fn();

    render(
      <PlayerBar
        track={sampleTrack}
        playing
        shuffle={false}
        repeat={false}
        currentTime={65}
        duration={240}
        volume={75}
        muted={false}
        onToggleShuffle={vi.fn()}
        onReplay={vi.fn()}
        onTogglePlay={vi.fn()}
        onNext={vi.fn()}
        onToggleRepeat={vi.fn()}
        onSeek={onSeek}
        onVolumeChange={vi.fn()}
        onToggleMute={vi.fn()}
        onOpenLyrics={onOpenLyrics}
        onOpenNowPlaying={onOpenNowPlaying}
      />
    );

    expect(screen.getByTestId("player-current-time")).toHaveTextContent("1:05");
    expect(screen.getByTestId("player-duration")).toHaveTextContent("4:00");

    const slider = screen.getByRole("slider", { name: /seek timeline/i });
    fireEvent.change(slider, { target: { value: "120" } });
    expect(onSeek).toHaveBeenCalledWith(120);

    await user.click(screen.getByRole("button", { name: /open lyrics view/i }));
    expect(onOpenLyrics).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /open now playing view/i }));
    expect(onOpenNowPlaying).toHaveBeenCalledTimes(1);
  });

  it("NowPlayingView highlights active synced lyric and seeks when clicking a lyric line", async () => {
    const user = userEvent.setup();
    const onSeek = vi.fn();
    const onClose = vi.fn();

    const syncedLines = [
      { time: 10, text: "Perjalanan membawamu" },
      { time: 20, text: "Bertemu denganku" }
    ];

    render(
      <NowPlayingView
        track={sampleTrack}
        playing
        shuffle={false}
        repeat={false}
        currentTime={21}
        duration={240}
        isFavorite={false}
        initialTab="lyrics"
        lyricsState={{
          lyrics: { found: true },
          syncedLines,
          plainLines: [],
          loading: false,
          error: ""
        }}
        onClose={onClose}
        onToggleFavorite={vi.fn()}
        onToggleShuffle={vi.fn()}
        onReplay={vi.fn()}
        onTogglePlay={vi.fn()}
        onNext={vi.fn()}
        onToggleRepeat={vi.fn()}
        onSeek={onSeek}
      />
    );

    const activeBtn = screen.getByRole("button", { name: "Bertemu denganku" });
    expect(activeBtn.className).toContain("active");

    await user.click(screen.getByRole("button", { name: "Perjalanan membawamu" }));
    expect(onSeek).toHaveBeenCalledWith(10);

    await user.click(screen.getByRole("button", { name: /close now playing/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("MobileNavbar renders bottom navigation tabs and updates active page", async () => {
    const user = userEvent.setup();
    const setPage = vi.fn();

    render(<MobileNavbar page={NAV_PAGES.HOME} setPage={setPage} />);

    const homeBtn = screen.getByRole("button", { name: /home/i });
    expect(homeBtn).toHaveAttribute("aria-current", "page");

    await user.click(screen.getByRole("button", { name: /trending/i }));
    expect(setPage).toHaveBeenCalledWith(NAV_PAGES.TRENDING);
  });

  it("PlayerBar and AddToPlaylistModal allow adding current track to existing or new playlists", async () => {
    const user = userEvent.setup();
    const onAddToPlaylist = vi.fn();
    const onToggleTrack = vi.fn();
    const onCreateAndAdd = vi.fn();

    render(
      <PlayerBar
        track={sampleTrack}
        playing
        shuffle={false}
        repeat={false}
        onToggleShuffle={vi.fn()}
        onReplay={vi.fn()}
        onTogglePlay={vi.fn()}
        onNext={vi.fn()}
        onToggleRepeat={vi.fn()}
        onAddToPlaylist={onAddToPlaylist}
      />
    );

    await user.click(screen.getByRole("button", { name: /add current track to playlist/i }));
    expect(onAddToPlaylist).toHaveBeenCalledWith(sampleTrack);

    const playlists = [{ id: "pl-1", name: "Chill Mix", tracks: [] }];
    render(
      <AddToPlaylistModal
        track={sampleTrack}
        playlists={playlists}
        onToggleTrack={onToggleTrack}
        onCreateAndAdd={onCreateAndAdd}
        onClose={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: /chill mix/i }));
    expect(onToggleTrack).toHaveBeenCalledWith(playlists[0], sampleTrack);

    await user.type(screen.getByRole("textbox", { name: /new playlist name/i }), "Night Drive");
    await user.click(screen.getByRole("button", { name: /create & add/i }));
    expect(onCreateAndAdd).toHaveBeenCalledWith("Night Drive", sampleTrack);
  });

  it("NowPlayingView triggers speed, sleep timer, share, and add to playlist actions", async () => {
    const user = userEvent.setup();
    const onCyclePlaybackRate = vi.fn();
    const onSetSleepTimer = vi.fn();
    const onShareTrack = vi.fn();

    render(
      <NowPlayingView
        track={sampleTrack}
        playing
        shuffle={false}
        repeat={false}
        currentTime={15}
        duration={200}
        isFavorite={false}
        playbackRate={1}
        sleepTimerMinutes={0}
        lyricsState={{ lyrics: null, syncedLines: [], plainLines: [], loading: false, error: "" }}
        onClose={vi.fn()}
        onToggleFavorite={vi.fn()}
        onAddToPlaylist={vi.fn()}
        onShareTrack={onShareTrack}
        onCyclePlaybackRate={onCyclePlaybackRate}
        onSetSleepTimer={onSetSleepTimer}
        onToggleShuffle={vi.fn()}
        onReplay={vi.fn()}
        onTogglePlay={vi.fn()}
        onNext={vi.fn()}
        onToggleRepeat={vi.fn()}
        onSeek={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: /change playback speed/i }));
    await user.click(screen.getByRole("button", { name: /toggle sleep timer/i }));
    await user.click(screen.getByRole("button", { name: /share track/i }));

    expect(onCyclePlaybackRate).toHaveBeenCalledTimes(1);
    expect(onSetSleepTimer).toHaveBeenCalledWith(15);
    expect(onShareTrack).toHaveBeenCalledWith(sampleTrack);
  });
});
