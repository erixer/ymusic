const SENSITIVE_KEY_PATTERN =
  /pass(word|phrase)?|token|secret|api[-_]?key|authorization|cookie|credential|service[-_]?role|private[-_]?key/i;

/**
 * Recursively redacts sensitive keys from objects before auditing or logging.
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {unknown}
 */
export function redactSensitiveMetadata(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (depth > 5) return "[TRUNCATED]";
  if (typeof value === "string") {
    return value.length > 300 ? `${value.slice(0, 300)}...[TRUNCATED]` : value;
  }
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => redactSensitiveMetadata(item, depth + 1));
  }
  /** @type {Record<string, unknown>} */
  const clean = {};
  for (const [k, v] of Object.entries(value)) {
    clean[k] = SENSITIVE_KEY_PATTERN.test(k) ? "[REDACTED]" : redactSensitiveMetadata(v, depth + 1);
  }
  return clean;
}

/**
 * Validates that a string is a valid 11-character YouTube video ID.
 * @param {unknown} videoId
 * @returns {boolean}
 */
export function isValidVideoId(videoId) {
  return typeof videoId === "string" && /^[a-zA-Z0-9_-]{11}$/.test(videoId);
}

/**
 * Ensures external URLs strictly use https: protocol.
 * Prevents javascript:, data:, or vbscript: URL injection.
 * @param {unknown} url
 * @returns {string}
 */
export function toSafeExternalUrl(url) {
  if (typeof url !== "string" || !url.trim()) return "";
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "https:") return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

/**
 * Generates a correlation/request ID in browser or test environments.
 * @returns {string}
 */
export function generateCorrelationId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `mf-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
