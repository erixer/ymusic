import { useMemo, useState } from "react";
import { ChevronRight, Headphones, LogOut, Music2, Play, Plus } from "lucide-react";
import Sidebar from "../components/Sidebar.jsx";
import YouTubePlayer from "../components/YouTubePlayer.jsx";
import TrackGrid from "../components/shared/TrackGrid.jsx";
import SearchBar from "../features/music-search/SearchBar.jsx";
import AuthModal from "../features/authentication/AuthModal.jsx";
import CreatePlaylistModal from "../features/playlists/CreatePlaylistModal.jsx";
import PlaylistSection from "../features/playlists/PlaylistSection.jsx";
import PlayerBar from "../features/music-player/PlayerBar.jsx";
import QueuePanel from "../features/music-player/QueuePanel.jsx";
import { useAuth } from "../hooks/useAuth.js";
import { useLibrary } from "../hooks/useLibrary.js";
import { useMusicDiscovery } from "../hooks/useMusicDiscovery.js";
import { usePlayer } from "../hooks/usePlayer.js";
import { NAV_PAGES } from "../constants/app.constants.js";

/** @type {string[]} */
const COLLECTION_PAGES = [
  NAV_PAGES.TRENDING,
  NAV_PAGES.FAVORITES,
  NAV_PAGES.LIBRARY,
  NAV_PAGES.PLAYLISTS
];

export default function App() {
  const [page, setPage] = useState(/** @type {string} */ (NAV_PAGES.HOME));
  const [authOpen, setAuthOpen] = useState(false);
  const [showPlaylistForm, setShowPlaylistForm] = useState(false);

  const auth = useAuth();
  const library = useLibrary();
  const discovery = useMusicDiscovery();
  const playerState = usePlayer({ queue: library.queue, setQueue: library.setQueue });

  const handleSearch = async (e) => {
    e?.preventDefault();
    setPage(NAV_PAGES.SEARCH);
    await discovery.executeSearch(discovery.query);
  };

  const handleAddToFirstPlaylist = (track) => {
    if (library.playlists[0]) {
      library.addToPlaylist(library.playlists[0].id, track);
    }
  };

  const displayItems = useMemo(() => {
    switch (page) {
      case NAV_PAGES.SEARCH:
        return discovery.items;
      case NAV_PAGES.TRENDING:
        return discovery.trending;
      case NAV_PAGES.FAVORITES:
        return library.favorites;
      case NAV_PAGES.PLAYLISTS:
        return library.playlists.flatMap((p) => p.tracks);
      case NAV_PAGES.LIBRARY: {
        const combined = [...library.favorites, ...library.playlists.flatMap((p) => p.tracks)];
        return combined.filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i);
      }
      default:
        return discovery.recommendations;
    }
  }, [page, discovery.items, discovery.trending, discovery.recommendations, library.favorites, library.playlists]);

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

  const gridProps = {
    playTrack: playerState.playTrack,
    favorites: library.favorites,
    toggleFavorite: library.toggleFavorite,
    addQueue: library.addQueue,
    playlists: library.playlists,
    onAddToPlaylist: handleAddToFirstPlaylist
  };

  return (
    <div className="app-shell">
      <Sidebar page={page} setPage={setPage} user={auth.user} onAuth={() => setAuthOpen(true)} />

      <main className="main-area">
        <header className="topbar">
          <SearchBar
            query={discovery.query}
            onChange={discovery.setQuery}
            onSubmit={handleSearch}
          />
          <div className="top-actions">
            {auth.user ? (
              <button type="button" className="ghost-btn" onClick={auth.signOut}>
                <LogOut size={16} /> Sign out
              </button>
            ) : (
              <button type="button" className="login-btn" onClick={() => setAuthOpen(true)}>
                Sign in
              </button>
            )}
            <div className="avatar top-avatar">{auth.user?.email?.[0]?.toUpperCase() || "M"}</div>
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

          {page === NAV_PAGES.HOME && (
            <>
              <section className="section-block">
                <div className="section-head">
                  <div>
                    <span className="eyebrow">MADE FOR YOUR TASTE</span>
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
              <div className="section-head">
                <div>
                  <span className="eyebrow">YOUR COLLECTION</span>
                  <h2>{page === NAV_PAGES.TRENDING ? "Top music videos" : page}</h2>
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
                  onViewTracks={(tracks) => {
                    discovery.setItems(tracks);
                    setPage(NAV_PAGES.SEARCH);
                  }}
                  onDeletePlaylist={library.deletePlaylist}
                />
              )}
              <TrackGrid tracks={displayItems} {...gridProps} />
              {!displayItems.length && (
                <div className="empty-state">
                  <Headphones size={28} />
                  <b>Nothing here yet</b>
                  <span>Search for music and add tracks to your collection.</span>
                </div>
              )}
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
        onToggleShuffle={() => playerState.setShuffle((v) => !v)}
        onReplay={() => {
          if (playerState.track) playerState.playTrack(playerState.track);
        }}
        onTogglePlay={() => playerState.setPlaying((v) => !v)}
        onNext={playerState.nextTrack}
        onToggleRepeat={() => playerState.setRepeat((v) => !v)}
      />

      {playerState.track && (
        <div className="youtube-dock">
          <YouTubePlayer
            track={playerState.track}
            onReady={playerState.setPlayer}
            onEnded={playerState.handleTrackEnded}
            onError={playerState.setPlayerError}
          />
        </div>
      )}

      {authOpen && (
        <AuthModal
          hasSupabase={auth.hasSupabase}
          onSignIn={auth.signIn}
          onSignUp={auth.signUp}
          onResetPassword={auth.resetPassword}
          onClose={() => setAuthOpen(false)}
        />
      )}

      {showPlaylistForm && (
        <CreatePlaylistModal
          onCreate={library.createPlaylist}
          onClose={() => setShowPlaylistForm(false)}
        />
      )}
    </div>
  );
}
