import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../server/app.js";
import { loadEnv } from "../../server/config/env.js";

describe("Security verification suite", () => {
  it("applies Helmet security headers and disables X-Powered-By", async () => {
    const { app } = createApp({
      envOverride: loadEnv({ NODE_ENV: "test", LOG_LEVEL: "silent" })
    });

    const res = await request(app).get("/api/health");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(res.headers["content-security-policy"]).toContain("https://www.youtube.com");
  });

  it("rejects unauthorized CORS origins", async () => {
    const { app } = createApp({
      envOverride: loadEnv({
        NODE_ENV: "test",
        CLIENT_ORIGIN: "https://musicflow.example.com",
        LOG_LEVEL: "silent"
      })
    });

    const res = await request(app)
      .get("/api/health")
      .set("Origin", "https://evil.attacker.example");
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("AUTHORIZATION_ERROR");
  });

  it("enforces authentication on GET /api/audit/me and isolates cross-user audit records", async () => {
    const verifyToken = vi.fn(async (token) => {
      if (token === "token-alice") return { id: "user-alice", email: "alice@example.com" };
      if (token === "token-bob") return { id: "user-bob", email: "bob@example.com" };
      return null;
    });

    const { app } = createApp({
      envOverride: loadEnv({ NODE_ENV: "test", LOG_LEVEL: "silent" }),
      verifyToken
    });

    // Unauthenticated access rejected
    const unauth = await request(app).get("/api/audit/me");
    expect(unauth.status).toBe(401);

    // Invalid token rejected
    const badToken = await request(app)
      .get("/api/audit/me")
      .set("Authorization", "Bearer forged-token");
    expect(badToken.status).toBe(401);

    // Alice records an audit event with a sensitive field that must be redacted
    const ingestRes = await request(app)
      .post("/api/audit")
      .set("Authorization", "Bearer token-alice")
      .send({
        action: "playlist.create",
        resourceType: "playlist",
        resourceId: "pl-alice",
        metadata: { password: "plaintext-password", secretToken: "abc" }
      });
    expect(ingestRes.status).toBe(202);

    // Alice sees her redacted audit event
    const aliceLogs = await request(app)
      .get("/api/audit/me")
      .set("Authorization", "Bearer token-alice");
    expect(aliceLogs.status).toBe(200);
    expect(aliceLogs.body.items).toHaveLength(1);
    expect(aliceLogs.body.items[0].metadata.password).toBe("[REDACTED]");
    expect(aliceLogs.body.items[0].metadata.secretToken).toBe("[REDACTED]");

    // Bob CANNOT see Alice's audit event
    const bobLogs = await request(app)
      .get("/api/audit/me")
      .set("Authorization", "Bearer token-bob");
    expect(bobLogs.status).toBe(200);
    expect(bobLogs.body.items).toHaveLength(0);
  });

  it("enforces authentication on GET /api/auth/me protected route", async () => {
    const verifyToken = vi.fn(async (token) => {
      if (token === "valid-jwt") return { id: "user-123", email: "me@example.com", role: "authenticated" };
      return null;
    });

    const { app } = createApp({
      envOverride: loadEnv({ NODE_ENV: "test", LOG_LEVEL: "silent" }),
      verifyToken
    });

    const unauth = await request(app).get("/api/auth/me");
    expect(unauth.status).toBe(401);

    const authed = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer valid-jwt");
    expect(authed.status).toBe(200);
    expect(authed.body.authenticated).toBe(true);
    expect(authed.body.user.id).toBe("user-123");
  });

  it("enforces JWT auth, payload validation, and strict per-user isolation on personalization endpoints", async () => {
    const verifyToken = vi.fn(async (token) => {
      if (token === "token-alice") return { id: "user-alice", email: "alice@example.com" };
      if (token === "token-bob") return { id: "user-bob", email: "bob@example.com" };
      return null;
    });

    const { app, personalizationRepository } = createApp({
      envOverride: loadEnv({ NODE_ENV: "test", LOG_LEVEL: "silent" }),
      verifyToken
    });

    // Unauthenticated rejected with 401
    expect((await request(app).get("/api/recommend/personalized")).status).toBe(401);
    expect((await request(app).post("/api/history/play").send({ id: "kYUjFR3GZlc", title: "X" })).status).toBe(401);

    // XSS / invalid thumbnail rejected with 400
    const badPayload = await request(app)
      .post("/api/history/play")
      .set("Authorization", "Bearer token-alice")
      .send({
        id: "kYUjFR3GZlc",
        title: "Track",
        thumbnail: "javascript:alert(1)"
      });
    expect(badPayload.status).toBe(400);
    expect(badPayload.body.code).toBe("VALIDATION_ERROR");

    // Alice plays a Koplo track & sets Dangdut Koplo genre
    personalizationRepository.setMemoryGenres("user-alice", ["Dangdut Koplo"]);
    const alicePlay = await request(app)
      .post("/api/history/play")
      .set("Authorization", "Bearer token-alice")
      .send({
        id: "kYUjFR3GZlc",
        title: "Denny Caknan",
        channelTitle: "DC Production",
        genre: "Dangdut Koplo"
      });
    expect(alicePlay.status).toBe(201);
    expect(alicePlay.body.playCount).toBe(1);

    // Bob plays a Global Pop track & sets Global Pop genre
    personalizationRepository.setMemoryGenres("user-bob", ["Global Pop"]);
    await request(app)
      .post("/api/history/play")
      .set("Authorization", "Bearer token-bob")
      .send({
        id: "HtWjEHbl0Q4",
        title: "LANY - Stuck",
        channelTitle: "LANY",
        genre: "Global Pop"
      });

    // Alice ONLY sees Alice's history/genres; Bob ONLY sees Bob's history/genres (zero cross-user leakage)
    const aliceRec = await request(app)
      .get("/api/recommend/personalized")
      .set("Authorization", "Bearer token-alice");
    expect(aliceRec.status).toBe(200);
    expect(aliceRec.body.items[0].id).toBe("kYUjFR3GZlc");
    expect(aliceRec.body.basis.favoriteGenres).toEqual(["Dangdut Koplo"]);

    const bobRec = await request(app)
      .get("/api/recommend/personalized")
      .set("Authorization", "Bearer token-bob");
    expect(bobRec.status).toBe(200);
    expect(bobRec.body.items[0].id).toBe("HtWjEHbl0Q4");
    expect(bobRec.body.basis.favoriteGenres).toEqual(["Global Pop"]);
  });

  it("rejects invalid audit payloads, SQLi-like resource types, and oversized bodies", async () => {
    const { app } = createApp({
      envOverride: loadEnv({ NODE_ENV: "test", REQUEST_BODY_LIMIT: "1kb", LOG_LEVEL: "silent" })
    });

    const badAction = await request(app).post("/api/audit").send({
      action: "admin.drop_database",
      resourceType: "users; DROP TABLE playlists;--"
    });
    expect(badAction.status).toBe(400);
    expect(badAction.body.code).toBe("VALIDATION_ERROR");

    const huge = await request(app)
      .post("/api/audit")
      .send({
        action: "playlist.create",
        resourceType: "playlist",
        metadata: { blob: "x".repeat(5000) }
      });
    expect(huge.status).toBe(413);
    expect(huge.body.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("enforces rate limiting on /api/search", async () => {
    const { app } = createApp({
      envOverride: loadEnv({
        NODE_ENV: "test",
        YOUTUBE_API_KEY: "test-key",
        RATE_LIMIT_MAX: "2",
        LOG_LEVEL: "silent"
      }),
      fetchImpl: vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ items: [] })
      })
    });

    await request(app).get("/api/search?q=rock");
    await request(app).get("/api/search?q=jazz");
    const blocked = await request(app).get("/api/search?q=pop");

    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe("RATE_LIMIT_EXCEEDED");
  });

  it("hides stack traces and internal error details in production mode", async () => {
    const { app } = createApp({
      envOverride: loadEnv({
        NODE_ENV: "production",
        YOUTUBE_API_KEY: "test-key",
        LOG_LEVEL: "silent"
      }),
      fetchImpl: vi.fn().mockRejectedValue(new Error("SENSITIVE_INTERNAL_DB_STRING"))
    });

    const res = await request(app).get("/api/search?q=ambient");
    expect(res.status).toBe(500);
    expect(res.body.error).toBe("Internal server error");
    expect(JSON.stringify(res.body)).not.toContain("SENSITIVE_INTERNAL_DB_STRING");
    expect(res.body.stack).toBeUndefined();
  });

  it("verifies YOUTUBE_API_KEY and SUPABASE_SERVICE_ROLE_KEY are never referenced in src/", () => {
    const srcRoot = path.resolve(process.cwd(), "src");
    /** @param {string} dir */
    function walk(dir) {
      /** @type {string[]} */
      const files = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) files.push(...walk(full));
        else if (/\.(js|jsx)$/.test(entry.name)) files.push(full);
      }
      return files;
    }

    for (const file of walk(srcRoot)) {
      const content = fs.readFileSync(file, "utf8");
      expect(content).not.toMatch(/YOUTUBE_API_KEY/);
      expect(content).not.toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
    }
  });
});
