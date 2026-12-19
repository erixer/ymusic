import { createApp } from "./app.js";

const { app, config, appLogger } = createApp();

const server = app.listen(config.port, () => {
  appLogger.info("MusicFlow API server started", {
    port: config.port,
    nodeEnv: config.nodeEnv,
    youtubeConfigured: Boolean(config.youtubeApiKey)
  });
});

function shutdown(signal) {
  appLogger.info("Shutting down MusicFlow API server", { signal });
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
