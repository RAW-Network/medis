// Server startup tasks: directories, cookie permissions, orphan cleanup, and yt-dlp updater.
const fs = require('fs');
const config = require('../config');
const { cleanupOnStartup } = require('../services/websocket.service');
const { scheduleYtdlpUpdate } = require('../services/update.service');

// Ensure all required storage and cookie directories exist.
exports.ensureDirectoriesExist = () => {
  const dirs = [
    config.storagePath,
    config.cookiesPath,
    config.videosPath,
    config.thumbnailsPath,
  ];

  dirs.forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
};

// Run startup initialization before opening the HTTP port.
exports.init = async () => {
  try {
    exports.ensureDirectoriesExist();

    // Restrict cookies folder permissions when supported by the host OS.
    if (fs.existsSync(config.cookiesPath)) {
      try {
        fs.chmodSync(config.cookiesPath, 0o700);
      } catch (e) {
        // Ignore on Docker/Windows mounts where chmod is not supported.
      }
    }

    await cleanupOnStartup();

    if (config.autoUpdateYtdlp) {
      scheduleYtdlpUpdate();
    }

    console.log(`[Config] Max queue limit: ${config.maxQueueLimit !== null ? config.maxQueueLimit : 'No Limit'}`);
    console.log(`[Config] Max playlist limit: ${config.playlistDownloadLimit !== null ? config.playlistDownloadLimit : 'No Limit'}`);
    console.log(`[Config] Auto-update yt-dlp: ${config.autoUpdateYtdlp ? 'enabled' : 'disabled'}`);
  } catch (error) {
    console.error('[Startup] Critical error during startup', error);
    process.exit(1);
  }
};
