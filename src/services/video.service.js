// Video metadata, transactional deletion, and orphaned file cleanup service.
const path = require('path');
const fs = require('fs');
const config = require('../config');
const CustomError = require('../utils/CustomError');
const websocketService = require('./websocket.service');
const videoRepository = require('../repositories/video.repository');

const _durationCache = new Map();

// Read the on-disk size (bytes) of a stored video file; returns null if unavailable.
function getFileSize(filename) {
  if (!filename) return null;
  try {
    return fs.statSync(path.join(config.videosPath, path.basename(filename))).size;
  } catch (_err) {
    return null;
  }
}

// Parse MP4 moov/mvhd atoms to extract duration in seconds without spawning ffprobe.
function readMp4Duration(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const fileSize = fs.fstatSync(fd).size;
    const hdr = Buffer.alloc(16);

    const findMvhd = (start, end) => {
      let pos = start;
      while (pos + 8 <= end) {
        const bytesRead = fs.readSync(fd, hdr, 0, Math.min(16, end - pos), pos);
        if (bytesRead < 8) break;

        let boxSize = hdr.readUInt32BE(0);
        const boxType = hdr.toString('ascii', 4, 8);
        let headerSize = 8;

        if (boxSize === 1 && bytesRead >= 16) {
          boxSize = Number(hdr.readBigUInt64BE(8));
          headerSize = 16;
        } else if (boxSize === 0) {
          boxSize = end - pos;
        }

        if (boxSize < headerSize || pos + boxSize > end) break;

        if (boxType === 'moov') {
          const found = findMvhd(pos + headerSize, pos + boxSize);
          if (found !== null) return found;
        } else if (boxType === 'mvhd') {
          const bodyLen = Math.min(32, boxSize - headerSize);
          const buf = Buffer.alloc(bodyLen);
          fs.readSync(fd, buf, 0, bodyLen, pos + headerSize);

          const version = buf[0];
          if (version === 1 && buf.length >= 32) {
            const timescale = buf.readUInt32BE(20);
            const duration = Number(buf.readBigUInt64BE(24));
            return timescale > 0 ? duration / timescale : null;
          }
          if (version === 0 && buf.length >= 20) {
            const timescale = buf.readUInt32BE(12);
            const duration = buf.readUInt32BE(16);
            return timescale > 0 ? duration / timescale : null;
          }
          return null;
        }

        pos += boxSize;
      }
      return null;
    };

    return findMvhd(0, fileSize);
  } catch (_err) {
    return null;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch (_closeErr) {
        // Ignore close errors.
      }
    }
  }
}

// Read cached duration (seconds) of a stored MP4 file; returns null if unavailable.
function getVideoDuration(filename) {
  if (!filename) return null;
  const safeName = path.basename(filename);
  if (_durationCache.has(safeName)) {
    return _durationCache.get(safeName);
  }
  const duration = readMp4Duration(path.join(config.videosPath, safeName));
  if (duration !== null) {
    _durationCache.set(safeName, duration);
  }
  return duration;
}

exports.getFileSize = getFileSize;
exports.getVideoDuration = getVideoDuration;

// Get a single video record by UUID.
exports.getVideoById = (id) => {
  return videoRepository.findById(id);
};

// Get all saved videos newest-first, enriched with current file size and duration.
exports.getAllVideos = () => {
  return videoRepository.findAll().map((video) => ({
    ...video,
    fileSize: getFileSize(video.filename),
    duration: getVideoDuration(video.filename),
  }));
};

// Save a newly downloaded video record.
exports.createVideo = (videoData) => {
  return videoRepository.create(videoData);
};

// Delete video files and database row atomically, then notify WebSocket clients.
exports.deleteVideoById = (id) => {
  const video = videoRepository.findById(id);

  if (!video) {
    throw new CustomError('Video not found in DB', 404);
  }

  const executeDelete = videoRepository.transaction(() => {
    try {
      if (video.filename) {
        const videoFilePath = path.join(config.videosPath, video.filename);
        if (fs.existsSync(videoFilePath)) {
          fs.unlinkSync(videoFilePath);
        }
      }

      if (video.thumbnailUrl) {
        const thumbnailFile = path.basename(video.thumbnailUrl);
        const thumbnailFilePath = path.join(config.thumbnailsPath, thumbnailFile);
        if (fs.existsSync(thumbnailFilePath)) {
          fs.unlinkSync(thumbnailFilePath);
        }
      }

      const info = videoRepository.delete(id);

      if (info.changes === 0) {
        throw new Error('Deletion from database failed unexpectedly');
      }
    } catch (fileErr) {
      console.error(fileErr);
      throw new Error('File deletion failed, rolling back DB change');
    }
  });

  try {
    executeDelete();
    if (video.filename) {
      _durationCache.delete(path.basename(video.filename));
    }
    websocketService.broadcast({
      type: 'VIDEO_DELETED',
      payload: { id },
    });
  } catch (err) {
    console.error(err);
    throw new CustomError('Failed to delete video due to a server error', 500);
  }
};

// Remove video and thumbnail files on disk that no longer exist in SQLite.
exports.cleanupOrphanedFiles = async () => {
  const dbVideos = videoRepository.getAllFilenames();

  const validVideoFiles = new Set();
  const validThumbnailFiles = new Set();

  dbVideos.forEach((video) => {
    if (video.filename) {
      validVideoFiles.add(video.filename);
    }
    if (video.thumbnailUrl) {
      validThumbnailFiles.add(path.basename(video.thumbnailUrl));
    }
  });

  try {
    const videoDiskFiles = await fs.promises.readdir(config.videosPath);

    for (const file of videoDiskFiles) {
      if (!validVideoFiles.has(file)) {
        await fs.promises.unlink(path.join(config.videosPath, file));
      }
    }

    const thumbnailDiskFiles = await fs.promises.readdir(config.thumbnailsPath);

    for (const file of thumbnailDiskFiles) {
      if (!validThumbnailFiles.has(file)) {
        await fs.promises.unlink(path.join(config.thumbnailsPath, file));
      }
    }
  } catch (err) {
    console.error(err);
  }
};
