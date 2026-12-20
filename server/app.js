import express from "express";
import { loadEnv } from "./config/env.js";
import { createLogger } from "./utils/logger.js";
import { requestContext } from "./middleware/requestContext.js";
import { createRequestLogger } from "./middleware/requestLogger.js";
import { createCorsMiddleware, createHelmetMiddleware } from "./middleware/security.js";
import { createRateLimiter } from "./middleware/rateLimiter.js";
import { createAuthMiddleware, createSupabaseTokenVerifier } from "./middleware/auth.js";
import { createErrorHandler } from "./middleware/errorHandler.js";
import { CacheService } from "./services/cache.service.js";
import { YouTubeService } from "./services/youtube.service.js";
import { LyricsService } from "./services/lyrics.service.js";
import { AuditRepository } from "./repositories/audit.repository.js";
import { CatalogRepository } from "./repositories/catalog.repository.js";
import { LyricsRepository } from "./repositories/lyrics.repository.js";
import { AlbumRepository } from "./repositories/album.repository.js";
import { PersonalizationRepository } from "./repositories/personalization.repository.js";
import { PersonalizationService } from "./services/personalization.service.js";
import { AuditService } from "./services/audit.service.js";
import { createMusicController } from "./controllers/music.controller.js";
import { createLyricsController } from "./controllers/lyrics.controller.js";
import { createAlbumController } from "./controllers/album.controller.js";
import { createPersonalizationController } from "./controllers/personalization.controller.js";
import { createAuditController } from "./controllers/audit.controller.js";
import { createHealthController } from "./controllers/health.controller.js";
import { createApiRouter } from "./routes/index.js";
import { NotFoundError } from "./utils/errors.js";

/**
 * Factory creating the configured Express application.
 * Accepts optional dependency overrides for deterministic unit/API/security testing.
 * @param {{
 *   envOverride?: ReturnType<typeof loadEnv>,
 *   fetchImpl?: typeof fetch,
 *   verifyToken?: ((token: string) => Promise<{ id: string, email?: string | null, role?: string | null } | null>) | null,
 *   auditRepository?: AuditRepository,
 *   catalogRepository?: CatalogRepository
 * }} [options]
 */
export function createApp(options = {}) {
  const config = options.envOverride || loadEnv();
  const app = express();

  app.disable("x-powered-by");
  if (config.isVercel || config.isProduction) {
    app.set("trust proxy", 1);
  }

  const appLogger = createLogger({ level: config.logLevel, stream: "application" });
  const auditLogger = createLogger({ level: config.logLevel, stream: "security_audit" });

  const cache = new CacheService({
    ttlMs: config.cacheTtlMs,
    maxEntries: config.cacheMaxEntries
  });

  const auditRepository =
    options.auditRepository ||
    new AuditRepository({
      supabaseUrl: config.supabaseUrl,
      supabaseServiceRoleKey: config.supabaseServiceRoleKey,
      logger: appLogger
    });

  const auditService = new AuditService({
    repository: auditRepository,
    auditLogger
  });

  const catalogRepository =
    options.catalogRepository ||
    new CatalogRepository({
      supabaseUrl: config.supabaseUrl,
      supabaseServiceRoleKey: config.supabaseServiceRoleKey,
      persistFilePath: config.isTest || config.isVercel ? null : undefined,
      logger: appLogger
    });

  const lyricsRepository = new LyricsRepository({
    supabaseUrl: config.supabaseUrl,
    supabaseServiceRoleKey: config.supabaseServiceRoleKey,
    persistFilePath: config.isTest || config.isVercel ? null : undefined,
    logger: appLogger
  });

  const albumRepository = new AlbumRepository({
    supabaseUrl: config.supabaseUrl,
    supabaseKey: config.supabaseServiceRoleKey || config.supabaseAnonKey,
    logger: appLogger
  });

  const personalizationRepository = new PersonalizationRepository({
    supabaseUrl: config.supabaseUrl,
    supabaseServiceRoleKey: config.supabaseServiceRoleKey,
    logger: appLogger
  });

  const personalizationService = new PersonalizationService({
    repository: personalizationRepository
  });

  const lyricsService = new LyricsService({
    cache,
    lyricsRepository,
    fetchImpl: options.fetchImpl || fetch
  });

  const youtubeService = new YouTubeService({
    apiKey: config.youtubeApiKey,
    cache,
    catalogRepository,
    onNewTracksSaved: config.isTest
      ? undefined
      : (tracks) => {
          void lyricsService.prefetchLyricsForTracks(tracks);
        },
    fetchImpl: options.fetchImpl || fetch
  });

  const verifyToken =
    options.verifyToken !== undefined
      ? options.verifyToken
      : createSupabaseTokenVerifier(config);

  const { optionalAuth, requireAuth } = createAuthMiddleware({
    verifyToken,
    auditService
  });

  const apiRateLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    limit: config.rateLimitMax
  });

  const auditRateLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    limit: config.auditRateLimitMax
  });

  // Core security, context, and parsing middleware
  app.use(requestContext);
  app.use(createHelmetMiddleware({ supabaseUrl: config.supabaseUrl }));
  app.use(createCorsMiddleware(config.allowedOrigins));
  app.use(express.json({ limit: config.requestBodyLimit }));
  app.use(createRequestLogger(appLogger));

  const musicController = createMusicController({ youtubeService, auditService });
  const lyricsController = createLyricsController({ lyricsService });
  const albumController = createAlbumController({ albumRepository });
  const personalizationController = createPersonalizationController({ personalizationService });
  const auditController = createAuditController({ auditService });
  const healthController = createHealthController({
    hasYouTubeKey: Boolean(config.youtubeApiKey)
  });

  app.use(
    "/api",
    createApiRouter({
      musicController,
      lyricsController,
      albumController,
      personalizationController,
      auditController,
      healthController,
      optionalAuth,
      requireAuth,
      apiRateLimiter,
      auditRateLimiter
    })
  );

  app.use((req, _res, next) => {
    next(new NotFoundError(`Route not found: ${req.method} ${req.path}`));
  });

  app.use(
    createErrorHandler({
      logger: appLogger,
      auditService,
      isProduction: config.isProduction
    })
  );

  return {
    app,
    config,
    appLogger,
    auditService,
    auditRepository,
    catalogRepository,
    personalizationRepository,
    youtubeService,
    cache
  };
}
