const SENSITIVE_KEY_PATTERN =
  /pass(word|phrase)?|token|secret|api[-_]?key|authorization|cookie|credential|service[-_]?role|private[-_]?key|session[-_]?id/i;

const MAX_DEPTH = 6;

/**
 * Recursively strips/redacts sensitive keys from metadata objects before logging or auditing.
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {unknown}
 */
export function redactSensitiveData(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (depth > MAX_DEPTH) return "[TRUNCATED]";
  if (typeof value === "string") {
    return value.length > 500 ? `${value.slice(0, 500)}...[TRUNCATED]` : value;
  }
  if (typeof value !== "object") return value;

  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => redactSensitiveData(item, depth + 1));
  }

  /** @type {Record<string, unknown>} */
  const clean = {};
  for (const [key, val] of Object.entries(value)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      clean[key] = "[REDACTED]";
    } else {
      clean[key] = redactSensitiveData(val, depth + 1);
    }
  }
  return clean;
}

/**
 * Strips ASCII control characters and trims strings.
 * @param {unknown} input
 * @param {number} [maxLen]
 * @returns {string}
 */
export function sanitizeText(input, maxLen = 200) {
  if (typeof input !== "string") return "";
  let cleaned = "";
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      cleaned += input[i];
    }
  }
  return cleaned.trim().slice(0, maxLen);
}

/**
 * Validates a YouTube video ID (11 URL-safe base64 characters).
 * @param {unknown} id
 * @returns {boolean}
 */
export function isValidYouTubeVideoId(id) {
  return typeof id === "string" && /^[a-zA-Z0-9_-]{11}$/.test(id);
}

/**
 * Validates that an external URL uses https: (or http: for localhost in dev)
 * and rejects javascript:, data:, vbscript: protocols.
 * @param {unknown} rawUrl
 * @returns {string}
 */
export function sanitizeExternalUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return "";
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return "";
    return parsed.toString();
  } catch {
    return "";
  }
}
