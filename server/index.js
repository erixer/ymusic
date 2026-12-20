import { createApp } from "./app.js";
import { startDailyCatalogSync } from "./services/dailySync.service.js";

const { app, config, appLogger, youtubeService } = createApp();

const dailySync = config.youtubeApiKey
  ? startDailyCatalogSync({ youtubeService, logger: appLogger })
  : null;

const server = app.listen(config.port, () => {
  appLogger.info("MusicFlow API server started", {
    port: config.port,
    nodeEnv: config.nodeEnv,
    youtubeConfigured: Boolean(config.youtubeApiKey),
    dailySyncEnabled: Boolean(dailySync)
  });
});

function shutdown(signal) {
  appLogger.info("Shutting down MusicFlow API server", { signal });
  dailySync?.stop();
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
