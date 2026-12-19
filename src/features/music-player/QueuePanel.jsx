import { X } from "lucide-react";
import { toSafeExternalUrl } from "../../utils/sanitize.js";

export default function QueuePanel({ track, queue, onPlayTrack, onRemoveItem, onClearQueue }) {
  return (
    <aside className="right-panel">
      <div className="right-head">
        <span className="eyebrow">UP NEXT</span>
        <button
          type="button"
          className="icon-btn"
          onClick={onClearQueue}
          title="Clear queue"
          aria-label="Clear queue"
        >
          <X size={17} />
        </button>
      </div>
      <h3>
        Playing queue <span>{queue.length}</span>
      </h3>
      {track && (
        <div className="now-playing-card">
          <img src={toSafeExternalUrl(track.thumbnail)} alt="" />
          <div>
            <b>{track.title}</b>
            <small>{track.channelTitle}</small>
          </div>
          <span className="playing-bars">▮▮▮</span>
        </div>
      )}
      <div className="queue-list">
        {queue.map((item, idx) => (
          <div className="queue-item" key={`${item.id}-${idx}`}>
            <img src={toSafeExternalUrl(item.thumbnail)} alt="" />
            <button type="button" onClick={() => onPlayTrack(item)}>
              <b>{item.title}</b>
              <small>{item.channelTitle}</small>
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onRemoveItem(idx)}
              aria-label={`Remove ${item.title} from queue`}
            >
              <X size={15} />
            </button>
          </div>
        ))}
        {!queue.length && (
          <p className="queue-empty">Your queue is clear. Add tracks with the + button.</p>
        )}
      </div>
      <div className="tip-card">
        <span className="tip-icon">✦</span>
        <b>Keep the vibe going</b>
        <p>Add songs to your queue to build a continuous listening session.</p>
      </div>
    </aside>
  );
}
