import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const MAX_MEMORY_RECORDS = 500;

/**
 * Persists audit records to Supabase `audit_logs` (when server-side service role is configured)
 * and maintains a bounded in-memory ring buffer as a non-blocking fallback.
 */
export class AuditRepository {
  /**
   * @param {{ supabaseUrl?: string, supabaseServiceRoleKey?: string, logger?: ReturnType<typeof import("../utils/logger.js").createLogger> }} [options]
   */
  constructor({ supabaseUrl = "", supabaseServiceRoleKey = "", logger } = {}) {
    this.logger = logger;
    /** @type {Array<Record<string, any>>} */
    this.memoryBuffer = [];
    this.client =
      supabaseUrl && supabaseServiceRoleKey && !supabaseUrl.includes("YOUR_PROJECT")
        ? createClient(supabaseUrl, supabaseServiceRoleKey, {
            auth: { persistSession: false, autoRefreshToken: false }
          })
        : null;
  }

  /**
   * @param {Record<string, any>} record
   */
  async insert(record) {
    /** @type {Record<string, any>} */
    const entry = {
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      ...record
    };

    this.memoryBuffer.unshift(entry);
    if (this.memoryBuffer.length > MAX_MEMORY_RECORDS) {
      this.memoryBuffer.pop();
    }

    if (this.client) {
      const { error } = await this.client.from("audit_logs").insert({
        actor_user_id: entry.actor_user_id,
        action: entry.action,
        resource_type: entry.resource_type,
        resource_id: entry.resource_id,
        status: entry.status,
        ip_address: entry.ip_address,
        user_agent: entry.user_agent,
        metadata: entry.metadata
      });

      if (error) {
        this.logger?.error("Failed to persist audit record to database", {
          action: entry.action,
          errorCode: error.code
        });
      }
    }

    return entry;
  }

  /**
   * Lists recent audit records strictly scoped to a specific actor_user_id.
   * @param {string} userId
   * @param {number} [limit]
   */
  async findByActor(userId, limit = 50) {
    if (this.client) {
      const { data, error } = await this.client
        .from("audit_logs")
        .select("id, actor_user_id, action, resource_type, resource_id, status, metadata, created_at")
        .eq("actor_user_id", userId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (!error && data) {
        return data;
      }
    }

    return this.memoryBuffer
      .filter((row) => row.actor_user_id === userId)
      .slice(0, limit)
      .map(({ ip_address: _ip, user_agent: _ua, ...safeRow }) => safeRow);
  }
}
