// Centralized configuration loaded from environment variables.
const path = require('path');
require('dotenv').config({ quiet: true });

const baseDataPath = path.resolve(__dirname, '../../data');
const baseCookiesPath = path.resolve(__dirname, '../../cookies');

// Parse a positive integer from env; returns null for unset/invalid values (no limit).
function parsePositiveIntOrNull(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = parseInt(value, 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

const config = {
  port: parseInt(process.env.PORT, 10) || 3000,
  maxQueueLimit: parsePositiveIntOrNull(process.env.MAX_QUEUE_LIMIT),
  playlistDownloadLimit: parsePositiveIntOrNull(process.env.PLAYLIST_DOWNLOAD_LIMIT),
  autoUpdateYtdlp: process.env.AUTO_UPDATE_YTDLP === 'true',
  ytdlpPath: process.env.YTDLP_PATH || 'yt-dlp',
  storagePath: baseDataPath,
  dbPath: path.join(baseDataPath, 'medis.db'),
  videosPath: path.join(baseDataPath, 'videos'),
  thumbnailsPath: path.join(baseDataPath, 'thumbnail'),
  cookiesPath: baseCookiesPath,
};

module.exports = config;
