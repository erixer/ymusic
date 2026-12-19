import { redactSensitiveData } from "./sanitize.js";

const LEVELS = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100
};

/**
 * Creates a structured JSON logger with automatic redaction and stream separation.
 * Application logs use stream="application"; security audit logs use stream="security_audit".
 * @param {{ level?: keyof typeof LEVELS, stream?: "application" | "security_audit" }} [options]
 */
export function createLogger(options = {}) {
  const minLevel = LEVELS[options.level || "info"] ?? LEVELS.info;
  const stream = options.stream || "application";

  /**
   * @param {"debug" | "info" | "warn" | "error"} level
   * @param {string} message
   * @param {Record<string, unknown>} [meta]
   */
  function emit(level, message, meta = {}) {
    if (LEVELS[level] < minLevel) return;
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      stream,
      message,
      ...(meta && Object.keys(meta).length > 0
        ? /** @type {Record<string, unknown>} */ (redactSensitiveData(meta))
        : {})
    };

    const line = JSON.stringify(entry);
    if (level === "error") {
      process.stderr.write(`${line}\n`);
    } else {
      process.stdout.write(`${line}\n`);
    }
  }

  return {
    debug: (message, meta) => emit("debug", message, meta),
    info: (message, meta) => emit("info", message, meta),
    warn: (message, meta) => emit("warn", message, meta),
    error: (message, meta) => emit("error", message, meta)
  };
}
