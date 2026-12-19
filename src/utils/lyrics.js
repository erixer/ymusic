/**
 * Formats seconds into mm:ss (or h:mm:ss for long tracks).
 * @param {number} totalSeconds
 * @returns {string}
 */
export function formatTime(totalSeconds) {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0:00";
  const rounded = Math.floor(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  const paddedSeconds = String(seconds).padStart(2, "0");
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${paddedSeconds}`;
  }
  return `${minutes}:${paddedSeconds}`;
}

const LRC_LINE_RE = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;

/**
 * Parses synced LRC text (`[mm:ss.xx] Lyric text`) into sorted `{ time, text }` entries.
 * @param {string | null | undefined} syncedLyrics
 * @returns {Array<{ time: number, text: string }>}
 */
export function parseLrc(syncedLyrics) {
  if (!syncedLyrics || typeof syncedLyrics !== "string") return [];
  /** @type {Array<{ time: number, text: string }>} */
  const entries = [];

  for (const rawLine of syncedLyrics.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const match = LRC_LINE_RE.exec(trimmed);
    if (!match) continue;
    const mins = Number(match[1]);
    const secs = Number(match[2]);
    const frac = match[3] ? Number(match[3].padEnd(3, "0")) / 1000 : 0;
    const text = match[4].trim();
    if (!text) continue;
    entries.push({ time: mins * 60 + secs + frac, text });
  }

  return entries.sort((a, b) => a.time - b.time);
}

/**
 * Returns the index of the currently active synced lyric line for `currentTime`.
 * Returns -1 before the first timestamp.
 * @param {Array<{ time: number, text: string }>} lines
 * @param {number} currentTime
 * @returns {number}
 */
export function getActiveLyricIndex(lines, currentTime) {
  if (!lines.length || !Number.isFinite(currentTime)) return -1;
  let active = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].time <= currentTime + 0.25) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}
