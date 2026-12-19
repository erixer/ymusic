/**
 * Bounded in-memory TTL cache to respect YouTube API quotas without unbounded memory growth.
 */
export class CacheService {
  /**
   * @param {{ ttlMs?: number, maxEntries?: number }} [options]
   */
  constructor({ ttlMs = 5 * 60 * 1000, maxEntries = 200 } = {}) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
    /** @type {Map<string, { expiresAt: number, value: unknown }>} */
    this.store = new Map();
  }

  /**
   * @param {string} key
   * @returns {any | null}
   */
  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  /**
   * @param {string} key
   * @param {unknown} value
   */
  set(key, value) {
    this.pruneExpired();
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, {
      expiresAt: Date.now() + this.ttlMs,
      value
    });
  }

  pruneExpired() {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (now > entry.expiresAt) {
        this.store.delete(key);
      }
    }
  }

  clear() {
    this.store.clear();
  }

  get size() {
    return this.store.size;
  }
}
