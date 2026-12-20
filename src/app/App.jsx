import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Headphones, LogOut, Music2, Play, Plus } from "lucide-react";
import Sidebar from "../components/Sidebar.jsx";
import MobileNavbar from "../components/MobileNavbar.jsx";
import YouTubePlayer from "../components/YouTubePlayer.jsx";
import TrackGrid from "../components/shared/TrackGrid.jsx";
import ProtectedRoute from "../components/shared/ProtectedRoute.jsx";
import UserAvatar from "../components/shared/UserAvatar.jsx";
import Toast from "../components/shared/Toast.jsx";
import PwaInstallBanner from "../components/shared/PwaInstallBanner.jsx";
import SearchBar from "../features/music-search/SearchBar.jsx";
import AuthModal from "../features/authentication/AuthModal.jsx";
import ProfileModal from "../features/authentication/ProfileModal.jsx";
import CreatePlaylistModal from "../features/playlists/CreatePlaylistModal.jsx";
import AddToPlaylistModal from "../features/playlists/AddToPlaylistModal.jsx";
import PlaylistSection from "../features/playlists/PlaylistSection.jsx";
import PlayerBar from "../features/music-player/PlayerBar.jsx";
import QueuePanel from "../features/music-player/QueuePanel.jsx";
import NowPlayingView from "../features/music-player/NowPlayingView.jsx";
import AlbumGrid from "../features/albums/AlbumGrid.jsx";
import AlbumDetail from "../features/albums/AlbumDetail.jsx";
import { useAuth } from "../hooks/useAuth.js";
import { useLibrary } from "../hooks/useLibrary.js";
import { useMusicDiscovery } from "../hooks/useMusicDiscovery.js";
import { usePlayer } from "../hooks/usePlayer.js";
import { useLyrics } from "../hooks/useLyrics.js";
import { usePwaInstall } from "../hooks/usePwaInstall.js";
import { useMediaSession } from "../hooks/useMediaSession.js";
import { NAV_PAGES } from "../constants/app.constants.js";
import { toSafeExternalUrl } from "../utils/sanitize.js";
import { buildTrackShareUrl, extractSharedTrackId } from "../utils/share.js";
import { getTrackById, recordUserPlay, saveTrackToCatalog } from "../lib/api.js";

/** @type {string[]} */
const COLLECTION_PAGES = [
  NAV_PAGES.TRENDING,
  NAV_PAGES.FAVORITES,
  NAV_PAGES.LIBRARY,
  NAV_PAGES.PLAYLISTS
];

/** @type {string[]} */
const PROTECTED_PAGES = [NAV_PAGES.FAVORITES, NAV_PAGES.LIBRARY, NAV_PAGES.PLAYLISTS];

export default function App() {
  const [page, setPage] = useState(/** @type {string} */ (NAV_PAGES.HOME));
  const [authOpen, setAuthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [showPlaylistForm, setShowPlaylistForm] = useState(false);
  const [playlistTargetTrack, setPlaylistTargetTrack] = useState(null);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [nowPlayingTab, setNowPlayingTab] = useState("player");
  const [toastMessage, setToastMessage] = useState("");
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage("");
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const auth = useAuth();
  const library = useLibrary(auth.user);
  const accessToken = auth.session?.access_token || null;
  const genreSignature = (auth.profile?.favorite_genres || []).join(",");
  const discovery = useMusicDiscovery({ accessToken, genreSignature });

  const openAccountModal = () => {
    if (auth.user) {
      setProfileOpen(true);
    } else {
      setAuthOpen(true);
    }
  };

  const catalogPool = useMemo(() => {
    const all = [
      ...discovery.trending,
      ...discovery.recommendations,
      ...discovery.items,
      ...discovery.albums.flatMap((a) => a.tracks || []),
      ...library.favorites
    ];
    return all.filter((t, i, arr) => t?.id && arr.findIndex((x) => x.id === t.id) === i);
  }, [discovery.trending, discovery.recommendations, discovery.items, discovery.albums, library.favorites]);

  const playerState = usePlayer({
    queue: library.queue,
    setQueue: library.setQueue,
    catalogPool,
    onTrackPlay: (track) => {
      library.addRecentlyPlayed(track);
      saveTrackToCatalog(track);
      if (accessToken) {
        recordUserPlay(track, accessToken).then(() => {
          discovery.refreshRecommendations();
        });
      }
    },
    onSleepTimerExpired: () => showToast("Sleep timer ended — playback paused")
  });
  const lyricsState = useLyrics(playerState.track, playerState.duration);
  const pwaInstall = usePwaInstall();

  useMediaSession({
    track: playerState.track,
    albumTitle: playerState.playbackContext?.albumTitle || "YMusic",
    playing: playerState.playing,
    currentTime: playerState.currentTime,
    duration: playerState.duration,
    playbackRate: playerState.playbackRate,
    onPlay: playerState.play,
    onPause: playerState.pause,
    onPrevious: playerState.previousTrack,
    onNext: playerState.nextTrack,
    onSeek: playerState.seekTo
  });

  const handleSearch = async (e) => {
    e?.preventDefault();
    setPage(NAV_PAGES.SEARCH);
    await discovery.executeSearch(discovery.query);
  };

  const handleToggleFavorite = useCallback(
    (track) => {
      const added = library.toggleFavorite(track);
      if (added) saveTrackToCatalog(track);
      showToast(added ? "Added to Favorites" : "Removed from Favorites");
    },
    [library, showToast]
  );

  const handleAddQueue = useCallback(
    (track) => {
      library.addQueue(track);
      saveTrackToCatalog(track);
      showToast("Added to playing queue");
    },
    [library, showToast]
  );

  const handleTogglePlaylistTrack = useCallback(
    (playlist, track) => {
      const added = library.togglePlaylistTrack(playlist.id, track);
      if (added) saveTrackToCatalog(track);
      showToast(added ? `Added to "${playlist.name}"` : `Removed from "${playlist.name}"`);
    },
    [library, showToast]
  );

  const handleCreatePlaylistAndAdd = useCallback(
    (name, track) => {
      const created = library.createPlaylist(name, track);
      if (created) {
        showToast(`Created "${created.name}" & added track`);
      }
    },
    [library, showToast]
  );

  const sharedTrackHandledRef = useRef(false);

  useEffect(() => {
    if (sharedTrackHandledRef.current || typeof window === "undefined") return;
    const sharedId = extractSharedTrackId(window.location.href);
    if (!sharedId) return;
    sharedTrackHandledRef.current = true;

    getTrackById(sharedId)
      .then((res) => {
        if (!res?.track) return;
        playerState.playTrack(res.track);
        setNowPlayingTab("player");
        setNowPlayingOpen(true);
        showToast(`Playing shared track: ${res.track.title}`);
      })
      .catch(() => {
        showToast("Shared track could not be loaded");
      });
  }, [playerState, showToast]);

  const handleShareTrack = useCallback(
    async (track) => {
      if (!track?.id) return;
      void saveTrackToCatalog(track);
      const shareUrl = buildTrackShareUrl(track.id);
      try {
        if (navigator.share) {
          await navigator.share({
            title: `${track.title} — YMusic`,
            text: `Listen to ${track.title} by ${track.channelTitle || "Unknown artist"} on YMusic`,
            url: shareUrl
          });
          return;
        }
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(shareUrl);
          showToast("YMusic link copied to clipboard");
          return;
        }
      } catch {
        // User cancelled share or clipboard unavailable
      }
      showToast("Ready to share YMusic track");
    },
    [showToast]
  );

  const handleSetSleepTimer = useCallback(
    (minutes) => {
      playerState.setSleepTimer(minutes);
      showToast(minutes > 0 ? `Sleep timer set for ${minutes} min` : "Sleep timer turned off");
    },
    [playerState, showToast]
  );

  const openNowPlaying = (tab = "player") => {
    if (!playerState.track) return;
    setNowPlayingTab(tab);
    setNowPlayingOpen(true);
  };

  const activePlaylist = useMemo(
    () => library.playlists.find((p) => p.id === selectedPlaylistId) || null,
    [library.playlists, selectedPlaylistId]
  );

  const displayItems = useMemo(() => {
    switch (page) {
      case NAV_PAGES.SEARCH:
        return discovery.items;
      case NAV_PAGES.TRENDING:
        return discovery.trending;
      case NAV_PAGES.FAVORITES:
        return library.favorites;
      case NAV_PAGES.PLAYLISTS:
        return activePlaylist
          ? activePlaylist.tracks
          : library.playlists.flatMap((p) => p.tracks);
      case NAV_PAGES.LIBRARY: {
        const combined = [...library.favorites, ...library.playlists.flatMap((p) => p.tracks)];
        return combined.filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i);
      }
      default:
        return discovery.recommendations;
    }
  }, [
    page,
    discovery.items,
    discovery.trending,
    discovery.recommendations,
    library.favorites,
    library.playlists,
    activePlaylist
  ]);

  const title =
    page === NAV_PAGES.HOME
      ? "Find your rhythm."
      : page === NAV_PAGES.LIBRARY
        ? "Your Library"
        : page;

  const subtitle =
    page === NAV_PAGES.HOME
      ? "A universe of music, curated from YouTube."
      : page === NAV_PAGES.TRENDING
        ? "Popular music videos in Indonesia."
        : "Your music, your mood, your moment.";

  const activeError = discovery.error || playerState.playerError;
  const isCurrentFavorite = Boolean(
    playerState.track && library.favorites.some((x) => x.id === playerState.track.id)
  );

  const gridProps = {
    playTrack: playerState.playTrack,
    favorites: library.favorites,
    toggleFavorite: handleToggleFavorite,
    addQueue: handleAddQueue,
    onAddToPlaylist: (track) => setPlaylistTargetTrack(track)
  };

  const userDisplayName =
    auth.profile?.full_name ||
    auth.user?.user_metadata?.full_name ||
    auth.user?.email?.split("@")[0] ||
    "M";
  const userAvatarUrl = toSafeExternalUrl(
    auth.profile?.avatar_url || auth.user?.user_metadata?.avatar_url
  );

  return (
    <div className="app-shell">
      <Sidebar
        page={page}
        setPage={setPage}
        user={auth.user}
        profile={auth.profile}
        onAuth={openAccountModal}
      />

      <main className="main-area">
        <PwaInstallBanner
          visible={pwaInstall.shouldShowBanner}
          canNativeInstall={pwaInstall.canNativeInstall}
          isIos={pwaInstall.isIos}
          onInstall={async () => {
            const res = await pwaInstall.promptInstall();
            if (res.outcome === "accepted") {
              showToast("YMusic app installed!");
            }
            return res;
          }}
          onDismiss={pwaInstall.dismiss}
        />

        <header className="topbar">
          <SearchBar
            query={discovery.query}
            onChange={discovery.setQuery}
            onSubmit={handleSearch}
          />
          <div className="top-actions">
            {auth.user ? (
              <>
                <button type="button" className="ghost-btn" onClick={() => setProfileOpen(true)}>
                  {userDisplayName}
                </button>
                <button type="button" className="ghost-btn" onClick={auth.signOut}>
                  <LogOut size={16} /> Sign out
                </button>
              </>
            ) : (
              <button type="button" className="login-btn" onClick={() => setAuthOpen(true)}>
                Sign in
              </button>
            )}
            <button
              type="button"
              className="avatar top-avatar"
              onClick={openAccountModal}
              aria-label={auth.user ? "Open profile settings" : "Sign in"}
            >
              <UserAvatar src={userAvatarUrl} name={userDisplayName} />
            </button>
          </div>
        </header>

        <section className="content">
          <div className="hero">
            <div className="hero-copy">
              <span className="eyebrow">
                <span className="live-dot" /> YOUR PERSONAL MUSIC SPACE
              </span>
              <h1>{title}</h1>
              <p>{subtitle}</p>
              {page === NAV_PAGES.HOME && (
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => setPage(NAV_PAGES.TRENDING)}
                >
                  <Play size={16} fill="currentColor" /> Explore trending
                </button>
              )}
            </div>
            <div className="hero-art">
              <div className="orb orb-one" />
              <div className="orb orb-two" />
              <div className="hero-disc">
                <div className="disc-hole" />
                <Music2 size={34} />
              </div>
              <span className="art-note note-one">♫</span>
              <span className="art-note note-two">♪</span>
            </div>
          </div>

          {page === NAV_PAGES.HOME && selectedAlbum && (
            <AlbumDetail
              album={selectedAlbum}
              currentTrackId={playerState.track?.id}
              favorites={library.favorites}
              onBack={() => setSelectedAlbum(null)}
              onPlayAlbumTrack={(album, track) => {
                playerState.playAlbumTrack(album, track);
                showToast(`Playing album "${album.title}" in order`);
              }}
              onToggleFavorite={handleToggleFavorite}
              onAddQueue={handleAddQueue}
              onAddToPlaylist={(track) => setPlaylistTargetTrack(track)}
            />
          )}

          {page === NAV_PAGES.HOME && !selectedAlbum && (
            <>
              {discovery.albums.length > 0 && (
                <section className="section-block">
                  <div className="section-head">
                    <div>
                      <span className="eyebrow">CURATED ALBUMS</span>
                      <h2>Music Albums</h2>
                    </div>
                  </div>
                  <AlbumGrid
                    albums={discovery.albums}
                    onOpenAlbum={(album) => setSelectedAlbum(album)}
                    onPlayAlbum={(album) => {
                      playerState.playAlbumTrack(album, album.tracks[0]);
                      showToast(`Playing album "${album.title}" in order`);
                    }}
                  />
                </section>
              )}

              {library.recentlyPlayed.length > 0 && (
                <section className="section-block">
                  <div className="section-head">
                    <div>
                      <span className="eyebrow">JUMP BACK IN</span>
                      <h2>Recently played</h2>
                    </div>
                  </div>
                  <TrackGrid tracks={library.recentlyPlayed.slice(0, 4)} {...gridProps} />
                </section>
              )}

              <section className="section-block">
                <div className="section-head">
                  <div>
                    <span className="eyebrow">
                      {discovery.recommendationBasis?.favoriteGenres?.length
                        ? `TAILORED FOR YOU · ${discovery.recommendationBasis.favoriteGenres.slice(0, 3).join(", ").toUpperCase()}`
                        : discovery.recommendationBasis?.totalPlays > 0
                          ? "BASED ON YOUR MOST PLAYED MUSIC"
                          : "MADE FOR YOUR TASTE"}
                    </span>
                    <h2>Recommended for you</h2>
                  </div>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setPage(NAV_PAGES.TRENDING)}
                  >
                    Explore all <ChevronRight size={15} />
                  </button>
                </div>
                <TrackGrid tracks={discovery.recommendations} {...gridProps} />
              </section>

              <section className="section-block">
                <div className="section-head">
                  <div>
                    <span className="eyebrow">WHAT&apos;S HOT</span>
                    <h2>Trending in Indonesia</h2>
                  </div>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setPage(NAV_PAGES.TRENDING)}
                  >
                    See all <ChevronRight size={15} />
                  </button>
                </div>
                <TrackGrid tracks={discovery.trending.slice(0, 8)} {...gridProps} />
              </section>
            </>
          )}

          {page === NAV_PAGES.SEARCH && (
            <section className="section-block">
              <div className="section-head">
                <div>
                  <span className="eyebrow">YOUTUBE MUSIC SEARCH</span>
                  <h2>Search results</h2>
                </div>
                <span className="muted">{discovery.items.length} tracks</span>
              </div>
              {discovery.loading ? (
                <div className="empty-state">Searching YouTube…</div>
              ) : (
                <TrackGrid tracks={displayItems} {...gridProps} />
              )}
            </section>
          )}

          {COLLECTION_PAGES.includes(page) && (
            <section className="section-block">
              <ProtectedRoute
                requireAuth={auth.hasSupabase && PROTECTED_PAGES.includes(page)}
                isAuthenticated={auth.isAuthenticated}
                loading={auth.loading}
                title={`Sign in to view ${page}`}
                description="Sign in with your Supabase account to access your protected library, playlists, and favorites."
                onRequestAuth={() => setAuthOpen(true)}
              >
                <div className="section-head">
                  <div>
                    <span className="eyebrow">YOUR COLLECTION</span>
                    <h2>
                      {page === NAV_PAGES.TRENDING
                        ? "Top music videos"
                        : page === NAV_PAGES.PLAYLISTS && activePlaylist
                          ? activePlaylist.name
                          : page}
                    </h2>
                  </div>
                  {page === NAV_PAGES.PLAYLISTS && (
                    <button
                      type="button"
                      className="primary-btn small"
                      onClick={() => setShowPlaylistForm(true)}
                    >
                      <Plus size={16} /> New playlist
                    </button>
                  )}
                </div>
                {page === NAV_PAGES.PLAYLISTS && (
                  <PlaylistSection
                    playlists={library.playlists}
                    selectedPlaylistId={selectedPlaylistId}
                    onSelectPlaylist={setSelectedPlaylistId}
                    onDeletePlaylist={(id) => {
                      if (selectedPlaylistId === id) setSelectedPlaylistId(null);
                      library.deletePlaylist(id);
                      showToast("Playlist deleted");
                    }}
                  />
                )}
                <TrackGrid
                  tracks={displayItems}
                  {...gridProps}
                  onRemoveFromPlaylist={
                    page === NAV_PAGES.PLAYLISTS && activePlaylist
                      ? (track) => {
                          library.removeFromPlaylist(activePlaylist.id, track.id);
                          showToast(`Removed from "${activePlaylist.name}"`);
                        }
                      : undefined
                  }
                />
                {!displayItems.length && (
                  <div className="empty-state">
                    <Headphones size={28} />
                    <b>Nothing here yet</b>
                    <span>Search for music and add tracks to your collection.</span>
                  </div>
                )}
              </ProtectedRoute>
            </section>
          )}

          {activeError && (
            <div className="error-banner" role="alert">
              {activeError}
            </div>
          )}
          <footer>
            MusicFlow uses YouTube for music discovery and playback. All video rights belong to
            their respective owners.
          </footer>
        </section>
      </main>

      <QueuePanel
        track={playerState.track}
        queue={library.queue}
        onPlayTrack={playerState.playTrack}
        onRemoveItem={library.removeFromQueue}
        onClearQueue={library.clearQueue}
      />

      <PlayerBar
        track={playerState.track}
        playing={playerState.playing}
        shuffle={playerState.shuffle}
        repeat={playerState.repeat}
        currentTime={playerState.currentTime}
        duration={playerState.duration}
        volume={playerState.volume}
        muted={playerState.muted}
        isFavorite={isCurrentFavorite}
        nowPlayingOpen={nowPlayingOpen}
        onToggleShuffle={() => playerState.setShuffle((v) => !v)}
        onReplay={playerState.previousTrack}
        onTogglePlay={playerState.togglePlay}
        onNext={playerState.nextTrack}
        onToggleRepeat={() => playerState.setRepeat((v) => !v)}
        onSeek={playerState.seekTo}
        onVolumeChange={playerState.changeVolume}
        onToggleMute={playerState.toggleMute}
        onToggleFavorite={handleToggleFavorite}
        onAddToPlaylist={(track) => setPlaylistTargetTrack(track)}
        onOpenNowPlaying={() => openNowPlaying("player")}
        onOpenLyrics={() => openNowPlaying("lyrics")}
      />

      <MobileNavbar page={page} setPage={setPage} />

      <Toast message={toastMessage} />

      {playerState.track && (
        <div className="youtube-dock">
          <YouTubePlayer
            track={playerState.track}
            playing={playerState.playing}
            onReady={playerState.setPlayer}
            onEnded={playerState.handleTrackEnded}
            onError={playerState.setPlayerError}
            onPlayStateChange={playerState.setPlaying}
          />
        </div>
      )}

      {nowPlayingOpen && playerState.track && (
        <NowPlayingView
          key={`${playerState.track.id}-${nowPlayingTab}`}
          track={playerState.track}
          playing={playerState.playing}
          shuffle={playerState.shuffle}
          repeat={playerState.repeat}
          currentTime={playerState.currentTime}
          duration={playerState.duration}
          isFavorite={isCurrentFavorite}
          playbackRate={playerState.playbackRate}
          sleepTimerMinutes={playerState.sleepTimerMinutes}
          initialTab={nowPlayingTab}
          lyricsState={lyricsState}
          onClose={() => setNowPlayingOpen(false)}
          onToggleFavorite={handleToggleFavorite}
          onAddToPlaylist={(track) => setPlaylistTargetTrack(track)}
          onShareTrack={handleShareTrack}
          onCyclePlaybackRate={playerState.cyclePlaybackRate}
          onSetSleepTimer={handleSetSleepTimer}
          onToggleShuffle={() => playerState.setShuffle((v) => !v)}
          onReplay={playerState.previousTrack}
          onTogglePlay={playerState.togglePlay}
          onNext={playerState.nextTrack}
          onToggleRepeat={() => playerState.setRepeat((v) => !v)}
          onSeek={playerState.seekTo}
        />
      )}

      {playlistTargetTrack && (
        <AddToPlaylistModal
          track={playlistTargetTrack}
          playlists={library.playlists}
          onToggleTrack={handleTogglePlaylistTrack}
          onCreateAndAdd={handleCreatePlaylistAndAdd}
          onClose={() => setPlaylistTargetTrack(null)}
        />
      )}

      {profileOpen && auth.user && (
        <ProfileModal
          user={auth.user}
          profile={auth.profile}
          onUpdateProfile={async (input) => {
            const res = await auth.updateProfile(input);
            if (!res?.error) {
              showToast("Profile & music genres updated");
              discovery.refreshRecommendations();
            }
            return res;
          }}
          onSignOut={async () => {
            await auth.signOut();
            showToast("Signed out");
          }}
          onClose={() => setProfileOpen(false)}
        />
      )}

      {(authOpen || auth.isRecoveryMode) && (
        <AuthModal
          hasSupabase={auth.hasSupabase}
          initialMode={auth.isRecoveryMode ? "update-password" : "login"}
          onSignIn={auth.signIn}
          onSignInWithGoogle={auth.signInWithGoogle}
          onSignInWithGoogleIdToken={auth.signInWithGoogleIdToken}
          onSignUp={auth.signUp}
          onResendVerification={auth.resendVerification}
          onResetPassword={auth.resetPassword}
          onUpdatePassword={auth.updatePassword}
          onClose={() => {
            setAuthOpen(false);
            auth.clearRecoveryMode();
          }}
        />
      )}

      {showPlaylistForm && (
        <CreatePlaylistModal
          onCreate={(name) => {
            const created = library.createPlaylist(name);
            if (created) showToast(`Playlist "${created.name}" created`);
          }}
          onClose={() => setShowPlaylistForm(false)}
        />
      )}
    </div>
  );
}
