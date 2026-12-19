import TrackCard from "../TrackCard.jsx";

export default function TrackGrid({
  tracks,
  playTrack,
  favorites,
  toggleFavorite,
  addQueue,
  onAddToPlaylist,
  onRemoveFromPlaylist = undefined
}) {
  if (!tracks?.length) {
    return <div className="empty-state">No tracks to show yet. Search for a song above.</div>;
  }

  return (
    <div className="track-grid">
      {tracks.map((track) => (
        <TrackCard
          key={track.id}
          track={track}
          onPlay={playTrack}
          isFavorite={favorites.some((x) => x.id === track.id)}
          onFavorite={toggleFavorite}
          onQueue={addQueue}
          onAddToPlaylist={onAddToPlaylist}
          onRemoveFromPlaylist={onRemoveFromPlaylist}
        />
      ))}
    </div>
  );
}
