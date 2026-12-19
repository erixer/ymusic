/**
 * @typedef {"success" | "failure" | "error"} AuditStatus
 *
 * @typedef {Object} AuditEventInput
 * @property {string} action - Canonical audit action from AUDIT_ACTIONS
 * @property {string} resourceType - Canonical resource type from AUDIT_RESOURCES
 * @property {string | null} [resourceId] - Optional identifier of the affected resource
 * @property {AuditStatus} [status] - Outcome of the action
 * @property {Record<string, unknown>} [metadata] - Non-sensitive structured metadata
 *
 * @typedef {Object} AuditRecord
 * @property {string} action
 * @property {string} resourceType
 * @property {string | null} resourceId
 * @property {AuditStatus} status
 * @property {Record<string, unknown>} metadata
 * @property {string} timestamp
 */

export {};
