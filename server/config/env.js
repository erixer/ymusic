import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  VERCEL: z.string().optional().default(""),
  VERCEL_URL: z.string().optional().default(""),
  VERCEL_PROJECT_PRODUCTION_URL: z.string().optional().default(""),
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  CLIENT_ORIGIN: z.string().default("http://localhost:5173"),
  YOUTUBE_API_KEY: z.string().optional().default(""),
  SUPABASE_URL: z.string().optional().default(""),
  SUPABASE_ANON_KEY: z.string().optional().default(""),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(""),
  VITE_SUPABASE_URL: z.string().optional().default(""),
  VITE_SUPABASE_ANON_KEY: z.string().optional().default(""),
  CACHE_TTL_MS: z.coerce.number().int().min(1000).default(5 * 60 * 1000),
  CACHE_MAX_ENTRIES: z.coerce.number().int().min(10).max(5000).default(200),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(50),
  AUDIT_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(120),
  REQUEST_BODY_LIMIT: z.string().default("16kb"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error", "silent"]).default("info")
});

/**
 * Parses and normalizes server environment variables.
 * Never logs or exposes secret values.
 * @param {Record<string, string | undefined>} [rawEnv]
 */
export function loadEnv(rawEnv = process.env) {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid server environment configuration: ${fields}`);
  }

  const data = parsed.data;
  const isVercel = Boolean(data.VERCEL);
  const allowedOrigins = data.CLIENT_ORIGIN.split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  for (const host of [data.VERCEL_URL, data.VERCEL_PROJECT_PRODUCTION_URL]) {
    const cleanHost = host.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
    if (cleanHost) {
      const origin = `https://${cleanHost}`;
      if (!allowedOrigins.includes(origin)) {
        allowedOrigins.push(origin);
      }
    }
  }

  return Object.freeze({
    nodeEnv: data.NODE_ENV,
    isProduction: data.NODE_ENV === "production",
    isTest: data.NODE_ENV === "test",
    isVercel,
    port: data.PORT,
    allowedOrigins,
    youtubeApiKey: data.YOUTUBE_API_KEY.trim(),
    supabaseUrl: (data.SUPABASE_URL || data.VITE_SUPABASE_URL).trim(),
    supabaseAnonKey: (data.SUPABASE_ANON_KEY || data.VITE_SUPABASE_ANON_KEY).trim(),
    supabaseServiceRoleKey: data.SUPABASE_SERVICE_ROLE_KEY.trim(),
    cacheTtlMs: data.CACHE_TTL_MS,
    cacheMaxEntries: data.CACHE_MAX_ENTRIES,
    rateLimitWindowMs: data.RATE_LIMIT_WINDOW_MS,
    rateLimitMax: data.RATE_LIMIT_MAX,
    auditRateLimitMax: data.AUDIT_RATE_LIMIT_MAX,
    requestBodyLimit: data.REQUEST_BODY_LIMIT,
    logLevel: data.NODE_ENV === "test" && !rawEnv.LOG_LEVEL ? "silent" : data.LOG_LEVEL
  });
}

export const env = loadEnv();
