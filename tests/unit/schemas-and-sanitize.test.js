import { describe, expect, it } from "vitest";
import {
  authCredentialsSchema,
  playlistNameSchema,
  searchInputSchema,
  videoIdSchema
} from "../../src/schemas/music.schema.js";
import {
  isValidVideoId,
  redactSensitiveMetadata,
  toSafeExternalUrl
} from "../../src/utils/sanitize.js";
import { redactSensitiveData, sanitizeExternalUrl } from "../../server/utils/sanitize.js";

describe("validation schemas & sanitization utilities", () => {
  it("validates YouTube video IDs strictly", () => {
    expect(videoIdSchema.safeParse("jfKfPfyJRdk").success).toBe(true);
    expect(isValidVideoId("jfKfPfyJRdk")).toBe(true);
    expect(isValidVideoId("short")).toBe(false);
    expect(isValidVideoId("<script>123")).toBe(false);
  });

  it("validates search queries, playlist names, and auth credentials", () => {
    expect(searchInputSchema.safeParse("a").success).toBe(false);
    expect(searchInputSchema.safeParse("lofi beats").success).toBe(true);
    expect(playlistNameSchema.safeParse("My Playlist").success).toBe(true);
    expect(authCredentialsSchema.safeParse({ email: "bad", password: "123" }).success).toBe(false);
    expect(
      authCredentialsSchema.safeParse({ email: "user@example.com", password: "secret123" }).success
    ).toBe(true);
  });

  it("blocks javascript: and non-HTTPS URLs", () => {
    expect(toSafeExternalUrl("javascript:alert(1)")).toBe("");
    expect(toSafeExternalUrl("http://example.com/img.png")).toBe("");
    expect(toSafeExternalUrl("https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg")).toBe(
      "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg"
    );
    expect(sanitizeExternalUrl("data:text/html,<script>alert(1)</script>")).toBe("");
  });

  it("recursively redacts sensitive keys on both client and server", () => {
    const payload = {
      query: "jazz",
      password: "super-secret-password",
      nested: { access_token: "jwt-123", apiKey: "AIza-fake-key", safe: "ok" }
    };

    const clientClean = /** @type {any} */ (redactSensitiveMetadata(payload));
    expect(clientClean.password).toBe("[REDACTED]");
    expect(clientClean.nested.access_token).toBe("[REDACTED]");
    expect(clientClean.nested.apiKey).toBe("[REDACTED]");
    expect(clientClean.nested.safe).toBe("ok");

    const serverClean = /** @type {any} */ (redactSensitiveData(payload));
    expect(serverClean.password).toBe("[REDACTED]");
    expect(serverClean.nested.access_token).toBe("[REDACTED]");
    expect(serverClean.nested.apiKey).toBe("[REDACTED]");
  });
});
