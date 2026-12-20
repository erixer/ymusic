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

const OFFSET_TAG_RE = /^\[offset:\s*([+-]?\d+)\s*\]$/i;
const TIMESTAMP_GLOBAL_RE = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

/**
 * Parses synced LRC text into chronologically sorted `{ time, text, isBreak? }` entries.
 * Supports:
 * - Multiple timestamps per line (e.g. `[00:12.00][01:24.50] Chorus`)
 * - Global `[offset:<ms>]` header tag per LRC spec (positive = earlier, negative = later)
 * - 1-, 2-, or 3-digit fractional seconds (`.5`, `.50`, `.500`)
 * - Instrumental break markers (`[01:20.00]` with empty text)
 *
 * @param {string | null | undefined} syncedLyrics
 * @returns {Array<{ time: number, text: string, isBreak?: boolean }>}
 */
export function parseLrc(syncedLyrics) {
  if (!syncedLyrics || typeof syncedLyrics !== "string") return [];

  let offsetSeconds = 0;
  /** @type {Array<{ time: number, text: string, isBreak?: boolean }>} */
  const rawEntries = [];

  for (const rawLine of syncedLyrics.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const offsetMatch = OFFSET_TAG_RE.exec(trimmed);
    if (offsetMatch) {
      offsetSeconds = Number(offsetMatch[1]) / 1000;
      continue;
    }

    /** @type {number[]} */
    const timestamps = [];
    TIMESTAMP_GLOBAL_RE.lastIndex = 0;
    let match = TIMESTAMP_GLOBAL_RE.exec(trimmed);
    while (match !== null) {
      const mins = Number(match[1]);
      const secs = Number(match[2]);
      const frac = match[3] ? Number(match[3].padEnd(3, "0")) / 1000 : 0;
      timestamps.push(mins * 60 + secs + frac);
      match = TIMESTAMP_GLOBAL_RE.exec(trimmed);
    }

    if (!timestamps.length) continue;

    const text = trimmed.replace(TIMESTAMP_GLOBAL_RE, "").trim();
    const isBreak = text.length === 0;

    for (const ts of timestamps) {
      rawEntries.push({ time: ts, text, isBreak });
    }
  }

  // Apply LRC [offset] tag (positive offset shifts timestamps earlier)
  const adjusted = rawEntries
    .map((entry) => ({
      ...entry,
      time: Math.max(0, Number((entry.time - offsetSeconds).toFixed(3)))
    }))
    .sort((a, b) => a.time - b.time);

  return adjusted;
}

/**
 * Exact binary-search lookup returning the index of the active synced lyric line
 * for `currentTime + syncOffsetSeconds`.
 * - Zero artificial lead bias (exact match to vocal timestamp).
 * - Returns -1 before the first lyric or during an instrumental break line.
 *
 * @param {Array<{ time: number, text: string, isBreak?: boolean }>} lines
 * @param {number} currentTime
 * @param {number} [syncOffsetSeconds]
 * @returns {number}
 */
export function getActiveLyricIndex(lines, currentTime, syncOffsetSeconds = 0) {
  if (!lines?.length || !Number.isFinite(currentTime)) return -1;
  const effectiveTime = currentTime + (Number.isFinite(syncOffsetSeconds) ? syncOffsetSeconds : 0);
  if (effectiveTime < lines[0].time) return -1;

  let low = 0;
  let high = lines.length - 1;
  let best = -1;

  while (low <= high) {
    const mid = (low + high) >>> 1;
    if (lines[mid].time <= effectiveTime) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  if (best >= 0 && lines[best].isBreak) {
    return -1;
  }
  return best;
}
