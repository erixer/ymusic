import { supabase, hasSupabase } from "../../lib/supabase.js";
import { redactSensitiveMetadata } from "../../utils/sanitize.js";
import { AUDIT_STATUS } from "./audit.constants.js";
import { AuditRepository } from "./audit.repository.js";

const MAX_LOCAL_HISTORY = 100;

/**
 * Centralized frontend Audit Service.
 * Ensures consistent structured audit events, automatic sensitive-data redaction,
 * UTC timestamps, and non-blocking delivery to the backend audit pipeline.
 */
export class AuditService {
  /**
   * @param {{ repository?: AuditRepository }} [options]
   */
  constructor({ repository } = {}) {
    this.repository =
      repository ||
      new AuditRepository({
        getAccessToken: async () => {
          if (!hasSupabase || !supabase) return null;
          const { data } = await supabase.auth.getSession();
          return data?.session?.access_token || null;
        }
      });
    /** @type {import("./audit.types.js").AuditRecord[]} */
    this.recentEvents = [];
  }

  /**
   * Records a client-side audit event.
   * @param {import("./audit.types.js").AuditEventInput} input
   * @returns {Promise<{ delivered: boolean, requestId: string, record: import("./audit.types.js").AuditRecord }>}
   */
  async logEvent(input) {
    /** @type {import("./audit.types.js").AuditRecord} */
    const record = {
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      status: input.status || AUDIT_STATUS.SUCCESS,
      metadata: /** @type {Record<string, unknown>} */ (
        redactSensitiveMetadata(input.metadata || {})
      ),
      timestamp: new Date().toISOString()
    };

    this.recentEvents.unshift(record);
    if (this.recentEvents.length > MAX_LOCAL_HISTORY) {
      this.recentEvents.pop();
    }

    const result = await this.repository.dispatch(record);
    return { ...result, record };
  }

  /**
   * Returns recent in-memory audit events for the current session.
   * @returns {import("./audit.types.js").AuditRecord[]}
   */
  getRecentEvents() {
    return [...this.recentEvents];
  }
}

export const auditService = new AuditService();
