import { describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { generateGoogleNoncePair } from "../../src/lib/googleIdentity.js";
import SearchBar from "../../src/features/music-search/SearchBar.jsx";
import TrackCard from "../../src/components/TrackCard.jsx";
import PlayerBar from "../../src/features/music-player/PlayerBar.jsx";
import CreatePlaylistModal from "../../src/features/playlists/CreatePlaylistModal.jsx";
import AuthModal from "../../src/features/authentication/AuthModal.jsx";
import ProtectedRoute from "../../src/components/shared/ProtectedRoute.jsx";
import AlbumGrid from "../../src/features/albums/AlbumGrid.jsx";
import ProfileModal from "../../src/features/authentication/ProfileModal.jsx";
import PwaInstallBanner from "../../src/components/shared/PwaInstallBanner.jsx";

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

  it("AuthModal supports Google OAuth button and AlbumGrid opens/plays curated albums", async () => {
    const user = userEvent.setup();
    const onSignInWithGoogle = vi.fn().mockResolvedValue({ message: "Redirecting" });

    render(
      <AuthModal
        hasSupabase
        onSignIn={vi.fn()}
        onSignInWithGoogle={onSignInWithGoogle}
        onSignUp={vi.fn()}
        onResetPassword={vi.fn()}
        onClose={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: /continue with google/i }));
    expect(onSignInWithGoogle).toHaveBeenCalledTimes(1);

    const onOpenAlbum = vi.fn();
    const onPlayAlbum = vi.fn();
    const album = {
      id: "indie-pop-nusantara",
      title: "Indie & Pop Nusantara",
      artist: "Raim Laode",
      genre: "Indonesian Pop",
      coverUrl: "https://i.ytimg.com/vi/Ke52dlHPEZc/hqdefault.jpg",
      tracks: [sampleTrack]
    };

    render(<AlbumGrid albums={[album]} onOpenAlbum={onOpenAlbum} onPlayAlbum={onPlayAlbum} />);
    await user.click(screen.getByRole("button", { name: /play album indie & pop nusantara/i }));
    expect(onPlayAlbum).toHaveBeenCalledWith(album);
  });

  it("ProfileModal updates display name, selects preferred genres, and triggers logout", async () => {
    const user = userEvent.setup();
    const onUpdateProfile = vi.fn().mockResolvedValue({ message: "Saved" });
    const onSignOut = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <ProfileModal
        user={{ id: "u-1", email: "khoiri@example.com", email_confirmed_at: "2026-12-20T00:00:00Z" }}
        profile={{
          full_name: "Khoiri",
          avatar_url: "",
          auth_provider: "google",
          email_verified: true,
          favorite_genres: ["Indonesian Pop"]
        }}
        onUpdateProfile={onUpdateProfile}
        onSignOut={onSignOut}
        onClose={onClose}
      />
    );

    const nameInput = screen.getByRole("textbox", { name: /display name/i });
    await user.clear(nameInput);
    await user.type(nameInput, "Achmad Khoiri");
    await user.click(screen.getByRole("button", { name: "Indie" }));
    await user.click(screen.getByRole("button", { name: /save profile & genres/i }));

    expect(onUpdateProfile).toHaveBeenCalledWith({
      fullName: "Achmad Khoiri",
      avatarUrl: "",
      favoriteGenres: ["Indonesian Pop", "Indie"]
    });

    await user.click(screen.getByRole("button", { name: /sign out/i }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("AuthModal initializes Google Identity Services with SHA-256 nonce and exchanges ID token", async () => {
    const pair = await generateGoogleNoncePair();
    expect(pair.rawNonce).toHaveLength(64);
    expect(pair.hashedNonce).toHaveLength(64);
    expect(pair.rawNonce).not.toBe(pair.hashedNonce);

    let capturedConfig = null;
    const renderButton = vi.fn();
    /** @type {any} */ (window).google = {
      accounts: {
        id: {
          initialize: vi.fn((cfg) => {
            capturedConfig = cfg;
          }),
          renderButton
        }
      }
    };

    const onSignInWithGoogleIdToken = vi.fn().mockResolvedValue({ message: "Berhasil masuk." });
    const onClose = vi.fn();

    render(
      <AuthModal
        hasSupabase
        googleClientId="123456-test.apps.googleusercontent.com"
        onSignIn={vi.fn()}
        onSignInWithGoogle={vi.fn()}
        onSignInWithGoogleIdToken={onSignInWithGoogleIdToken}
        onSignUp={vi.fn()}
        onResetPassword={vi.fn()}
        onClose={onClose}
      />
    );

    expect(screen.getByTestId("google-gis-button")).toBeInTheDocument();
    await waitFor(() => expect(renderButton).toHaveBeenCalledTimes(1));
    expect(capturedConfig?.client_id).toBe("123456-test.apps.googleusercontent.com");
    expect(capturedConfig?.nonce).toHaveLength(64);

    await act(async () => {
      await capturedConfig.callback({ credential: "fake.google.id.token" });
    });
    expect(onSignInWithGoogleIdToken).toHaveBeenCalledWith(
      "fake.google.id.token",
      expect.any(String)
    );
    expect(onClose).toHaveBeenCalledTimes(1);

    delete /** @type {any} */ (window).google;
  });

  it("PwaInstallBanner triggers native install, shows iOS guide fallback, and dismisses", async () => {
    const user = userEvent.setup();
    const onInstall = vi.fn().mockResolvedValue({ outcome: "accepted" });
    const onDismiss = vi.fn();

    const { rerender } = render(
      <PwaInstallBanner
        visible
        canNativeInstall
        isIos={false}
        onInstall={onInstall}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByText(/install ymusic app/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^install$/i }));
    expect(onInstall).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /tutup popup install/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    rerender(
      <PwaInstallBanner
        visible
        canNativeInstall={false}
        isIos
        onInstall={onInstall}
        onDismiss={onDismiss}
      />
    );
    await user.click(screen.getByRole("button", { name: /^install$/i }));
    expect(screen.getByText(/add to home screen/i)).toBeInTheDocument();
  });
});
