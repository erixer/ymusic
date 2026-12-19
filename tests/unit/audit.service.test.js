import { describe, expect, it, vi } from "vitest";
import { AuditRepository } from "../../src/services/audit/audit.repository.js";
import { AuditService } from "../../src/services/audit/audit.service.js";
import { AUDIT_ACTIONS, AUDIT_RESOURCES } from "../../src/services/audit/audit.constants.js";

describe("frontend AuditService", () => {
  it("redacts secrets, stamps UTC timestamp, and sends Bearer token + X-Request-Id", async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: true });
    const repo = new AuditRepository({
      endpoint: "/api/audit",
      fetchImpl: mockFetch,
      getAccessToken: async () => "test-jwt-token"
    });
    const service = new AuditService({ repository: repo });

    const result = await service.logEvent({
      action: AUDIT_ACTIONS.PLAYLIST_CREATE,
      resourceType: AUDIT_RESOURCES.PLAYLIST,
      resourceId: "pl-1",
      metadata: { name: "Focus", password: "should-not-leak", apiKey: "secret-key" }
    });

    expect(result.delivered).toBe(true);
    expect(result.record.timestamp).toMatch(/Z$/);
    expect(result.record.metadata.password).toBe("[REDACTED]");
    expect(result.record.metadata.apiKey).toBe("[REDACTED]");
    expect(service.getRecentEvents()).toHaveLength(1);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [, options] = mockFetch.mock.calls[0];
    expect(options.headers.Authorization).toBe("Bearer test-jwt-token");
    expect(options.headers["X-Request-Id"]).toBeTruthy();
    expect(options.body).not.toContain("should-not-leak");
    expect(options.body).not.toContain("secret-key");
  });

  it("never throws when the audit endpoint is unreachable", async () => {
    const failingFetch = vi.fn().mockRejectedValue(new Error("Network down"));
    const repo = new AuditRepository({ fetchImpl: failingFetch });
    const service = new AuditService({ repository: repo });

    const result = await service.logEvent({
      action: AUDIT_ACTIONS.FAVORITE_ADD,
      resourceType: AUDIT_RESOURCES.FAVORITE,
      resourceId: "jfKfPfyJRdk"
    });

    expect(result.delivered).toBe(false);
    expect(service.getRecentEvents()).toHaveLength(1);
  });
});
