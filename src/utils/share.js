const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Builds a YMusic deep-link URL for sharing a track (never a YouTube URL).
 * Example: `https://ymusic-gamma.vercel.app/?track=jfKfPfyJRdk`
 * @param {string} trackId
 * @param {string} [origin]
 */
export function buildTrackShareUrl(
  trackId,
  origin = typeof window !== "undefined" ? window.location.origin : ""
) {
  const cleanId = String(trackId || "").trim();
  const baseOrigin = String(origin || "").replace(/\/+$/, "");
  if (!YOUTUBE_VIDEO_ID_RE.test(cleanId) || !baseOrigin) {
    return baseOrigin || "/";
  }
  return `${baseOrigin}/?track=${encodeURIComponent(cleanId)}`;
}

/**
 * Extracts a validated 11-character YouTube video ID from a YMusic shared URL.
 * Supports both `/?track=<videoId>` and `/track/<videoId>`.
 * @param {string} [href]
 * @returns {string | null}
 */
export function extractSharedTrackId(
  href = typeof window !== "undefined" ? window.location.href : ""
) {
  if (!href) return null;
  try {
    const url = new URL(href, "https://ymusic.local");
    const fromQuery = url.searchParams.get("track")?.trim() || "";
    if (YOUTUBE_VIDEO_ID_RE.test(fromQuery)) {
      return fromQuery;
    }
    const pathMatch = url.pathname.match(/^\/track\/([a-zA-Z0-9_-]{11})\/?$/);
    if (pathMatch && YOUTUBE_VIDEO_ID_RE.test(pathMatch[1])) {
      return pathMatch[1];
    }
    return null;
  } catch {
    return null;
  }
}
