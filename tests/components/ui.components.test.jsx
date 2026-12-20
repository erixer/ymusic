import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SearchBar from "../../src/features/music-search/SearchBar.jsx";
import TrackCard from "../../src/components/TrackCard.jsx";
import PlayerBar from "../../src/features/music-player/PlayerBar.jsx";
import CreatePlaylistModal from "../../src/features/playlists/CreatePlaylistModal.jsx";
import AuthModal from "../../src/features/authentication/AuthModal.jsx";
import ProtectedRoute from "../../src/components/shared/ProtectedRoute.jsx";

const sampleTrack = {
  id: "jfKfPfyJRdk",
  title: "Lofi Hip Hop Radio",
  channelTitle: "Lofi Girl",
  thumbnail: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg"
};

describe("UI Components", () => {
  it("SearchBar updates query and submits search", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onSubmit = vi.fn((e) => e.preventDefault());

    render(<SearchBar query="lofi" onChange={onChange} onSubmit={onSubmit} />);
    const input = screen.getByRole("textbox", { name: /search music/i });
    await user.type(input, "!");
    expect(onChange).toHaveBeenCalled();

    await user.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("TrackCard invokes play, favorite, queue, and add-to-playlist handlers", async () => {
    const user = userEvent.setup();
    const onPlay = vi.fn();
    const onFavorite = vi.fn();
    const onQueue = vi.fn();
    const onAddToPlaylist = vi.fn();

    render(
      <TrackCard
        track={sampleTrack}
        onPlay={onPlay}
        isFavorite={false}
        onFavorite={onFavorite}
        onQueue={onQueue}
        hasPlaylist
        onAddToPlaylist={onAddToPlaylist}
      />
    );

    await user.click(screen.getByRole("button", { name: /play lofi hip hop radio/i }));
    await user.click(screen.getByRole("button", { name: /add to favorites/i }));
    await user.click(screen.getByRole("button", { name: /add to queue/i }));
    await user.click(screen.getByRole("button", { name: /add to playlist/i }));

    expect(onPlay).toHaveBeenCalledWith(sampleTrack);
    expect(onFavorite).toHaveBeenCalledWith(sampleTrack);
    expect(onQueue).toHaveBeenCalledWith(sampleTrack);
    expect(onAddToPlaylist).toHaveBeenCalledWith(sampleTrack);
  });

  it("PlayerBar renders track metadata and triggers controls", async () => {
    const user = userEvent.setup();
    const onTogglePlay = vi.fn();
    const onNext = vi.fn();

    render(
      <PlayerBar
        track={sampleTrack}
        playing={false}
        shuffle={false}
        repeat={false}
        onToggleShuffle={vi.fn()}
        onReplay={vi.fn()}
        onTogglePlay={onTogglePlay}
        onNext={onNext}
        onToggleRepeat={vi.fn()}
      />
    );

    expect(screen.getByText("Lofi Hip Hop Radio")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^play$/i }));
    await user.click(screen.getByRole("button", { name: /next track/i }));
    expect(onTogglePlay).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("CreatePlaylistModal validates and submits new playlist name", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn();
    const onClose = vi.fn();

    render(<CreatePlaylistModal onCreate={onCreate} onClose={onClose} />);
    await user.type(screen.getByRole("textbox", { name: /playlist name/i }), "Workout Mix");
    await user.click(screen.getByRole("button", { name: /^create$/i }));

    expect(onCreate).toHaveBeenCalledWith("Workout Mix");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("AuthModal switches between sign in, sign up, and password reset modes", async () => {
    const user = userEvent.setup();
    const onSignIn = vi.fn().mockResolvedValue({ message: "Berhasil masuk." });
    const onResetPassword = vi.fn().mockResolvedValue({ message: "Reset sent." });

    render(
      <AuthModal
        hasSupabase
        onSignIn={onSignIn}
        onSignUp={vi.fn()}
        onResetPassword={onResetPassword}
        onClose={vi.fn()}
      />
    );

    await user.type(screen.getByPlaceholderText(/email address/i), "user@example.com");
    await user.type(screen.getByPlaceholderText(/password/i), "secret123");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));
    expect(onSignIn).toHaveBeenCalledWith("user@example.com", "secret123");

    await user.click(screen.getByRole("button", { name: /forgot password/i }));
    await user.click(screen.getByRole("button", { name: /send reset link/i }));
    expect(onResetPassword).toHaveBeenCalledWith("user@example.com");
  });

  it("ProtectedRoute gates private content until authenticated", async () => {
    const user = userEvent.setup();
    const onRequestAuth = vi.fn();

    const { rerender } = render(
      <ProtectedRoute
        isAuthenticated={false}
        loading={false}
        onRequestAuth={onRequestAuth}
      >
        <div>Secret Playlist Content</div>
      </ProtectedRoute>
    );

    expect(screen.queryByText("Secret Playlist Content")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /sign in to continue/i }));
    expect(onRequestAuth).toHaveBeenCalledTimes(1);

    rerender(
      <ProtectedRoute
        isAuthenticated
        loading={false}
        onRequestAuth={onRequestAuth}
      >
        <div>Secret Playlist Content</div>
      </ProtectedRoute>
    );
    expect(screen.getByText("Secret Playlist Content")).toBeInTheDocument();
  });
});
