import { generateCorrelationId } from "../../utils/sanitize.js";

/**
 * Sends sanitized audit events to the backend `/api/audit` endpoint.
 * Fails silently on network unavailability so audit logging never disrupts UX.
 */
export class AuditRepository {
  /**
   * @param {{
   *   endpoint?: string,
   *   fetchImpl?: typeof fetch,
   *   getAccessToken?: () => Promise<string | null>
   * }} [options]
   */
  constructor({
    endpoint = "/api/audit",
    fetchImpl = (input, init) => fetch(input, init),
    getAccessToken
  } = {}) {
    this.endpoint = endpoint;
    this.fetchImpl = fetchImpl;
    this.getAccessToken = getAccessToken || (async () => null);
  }

  /**
   * @param {import("./audit.types.js").AuditRecord} record
   * @returns {Promise<{ delivered: boolean, requestId: string }>}
   */
  async dispatch(record) {
    const requestId = generateCorrelationId();
    try {
      const token = await this.getAccessToken();
      /** @type {Record<string, string>} */
      const headers = {
        "Content-Type": "application/json",
        "X-Request-Id": requestId
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await this.fetchImpl(this.endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: record.action,
          resourceType: record.resourceType,
          resourceId: record.resourceId,
          status: record.status,
          metadata: record.metadata
        }),
        keepalive: true
      });

      return { delivered: response.ok, requestId };
    } catch {
      return { delivered: false, requestId };
    }
  }
}
