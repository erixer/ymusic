import { redactSensitiveData } from "../utils/sanitize.js";

/**
 * Centralized server-side Audit Service.
 * Emits structured JSON security audit logs (separate from application logs)
 * and persists records via AuditRepository without blocking request paths.
 */
export class AuditService {
  /**
   * @param {{ repository: import("../repositories/audit.repository.js").AuditRepository, auditLogger: ReturnType<typeof import("../utils/logger.js").createLogger> }} options
   */
  constructor({ repository, auditLogger }) {
    this.repository = repository;
    this.auditLogger = auditLogger;
  }

  /**
   * Records an audit event with automatic sensitive-data redaction and UTC timestamps.
   * @param {{
   *   action: string,
   *   resourceType: string,
   *   resourceId?: string | null,
   *   status?: "success" | "failure" | "error",
   *   actorUserId?: string | null,
   *   req?: import("express").Request,
   *   metadata?: Record<string, unknown>
   * }} event
   */
  async record(event) {
    const reqAny = /** @type {any} */ (event.req);
    const ctx = reqAny?.context || {};
    const actorUserId = event.actorUserId ?? reqAny?.user?.id ?? null;

    const cleanMetadata = /** @type {Record<string, unknown>} */ (
      redactSensitiveData({
        ...(event.metadata || {}),
        ...(ctx.requestId ? { requestId: ctx.requestId } : {})
      })
    );

    const record = {
      actor_user_id: actorUserId,
      action: event.action,
      resource_type: event.resourceType,
      resource_id: event.resourceId ?? null,
      status: event.status || "success",
      ip_address: ctx.ip || null,
      user_agent: ctx.userAgent || null,
      metadata: cleanMetadata
    };

    this.auditLogger.info("Audit event recorded", record);

    try {
      return await this.repository.insert(record);
    } catch {
      return record;
    }
  }

  /**
   * Returns recent audit events belonging exclusively to the given authenticated user.
   * @param {string} userId
   * @param {number} [limit]
   */
  async listForUser(userId, limit = 50) {
    return this.repository.findByActor(userId, limit);
  }
}
