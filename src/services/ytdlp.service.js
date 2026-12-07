// Wrapper around yt-dlp for playlist extraction and MP4 video downloads.
const YTDlpWrap = require('yt-dlp-wrap').default;
const fs = require('fs');
const config = require('../config');

const ytdlp = new YTDlpWrap(config.ytdlpPath);

// Shared yt-dlp flags using Node.js as the JavaScript extractor runtime.
const COMMON_ARGS = ['--js-runtimes', 'node'];

// Extract flat playlist entries as JSON objects without downloading media.
exports.getPlaylistItems = async (url, limit, cookiesPath) => {
  const args = [...COMMON_ARGS, url, '--flat-playlist', '--dump-json'];
  if (limit) args.push('--playlist-end', String(limit));

  if (cookiesPath && fs.existsSync(cookiesPath)) {
    try {
      fs.chmodSync(cookiesPath, 0o600);
    } catch (err) {
      console.warn('[yt-dlp] Could not set 600 permission on cookies.txt:', err.message);
    }
    args.push('--cookies', cookiesPath);
  }

  const stdout = await ytdlp.execPromise(args);
  return stdout
    .trim()
    .split('\n')
    .filter((line) => line)
    .map((line) => JSON.parse(line));
};

// Download and mux media to MP4 while reporting parsed progress metrics.
exports.executeDownload = (url, outputPath, cookiesPath, onProgress) => {
  return new Promise((resolve, reject) => {
    const args = [
      ...COMMON_ARGS,
      url,
      '-f', 'bestvideo[vcodec^=avc1]+bestaudio[acodec^=mp4a]/best[vcodec^=avc1]/best[ext=mp4]/best',
      '-o', outputPath,
      '--write-info-json',
      '--newline',
      '--progress', '--no-part', '--merge-output-format', 'mp4',
    ];

    if (cookiesPath && fs.existsSync(cookiesPath)) {
      try {
        fs.chmodSync(cookiesPath, 0o600);
      } catch (err) {
        console.warn('[yt-dlp] Could not set 600 permission on cookies.txt:', err.message);
      }
      args.push('--cookies', cookiesPath);
    }

    const downloader = ytdlp.exec(args);

    if (onProgress) {
      downloader.on('ytDlpEvent', (eventType, eventData) => {
        if (eventType === 'download' && eventData.includes('%')) {
          const percentMatch = eventData.match(/(\d+\.?\d*)%/);
          const speedMatch = eventData.match(/at\s+([\d.]+)(KiB|MiB|GiB)\/s/);
          const etaMatch = eventData.match(/ETA\s+(\d+):(\d+)/);

          if (percentMatch) {
            const percent = parseFloat(percentMatch[1]);

            let speedBytes = 0;
            if (speedMatch) {
              const val = parseFloat(speedMatch[1]);
              const unit = speedMatch[2];
              if (unit === 'KiB') speedBytes = val * 1024;
              else if (unit === 'MiB') speedBytes = val * 1048576;
              else if (unit === 'GiB') speedBytes = val * 1073741824;
            }

            let etaSecs = 0;
            if (etaMatch) {
              etaSecs = parseInt(etaMatch[1], 10) * 60 + parseInt(etaMatch[2], 10);
            }

            if (!isNaN(percent)) onProgress(percent, speedBytes, etaSecs);
          }
        }
      });
    }

    downloader.on('close', resolve);
    downloader.on('error', reject);
  });
};
