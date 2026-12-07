// SQLite data access layer for the videos table.
const db = require('../config/database');

// Find a single video by UUID.
exports.findById = (id) => {
  const stmt = db.prepare('SELECT * FROM videos WHERE id = ?');
  return stmt.get(id);
};

// List all videos ordered by creation time (newest first).
exports.findAll = () => {
  const stmt = db.prepare('SELECT * FROM videos ORDER BY createdAt DESC');
  return stmt.all();
};

// Insert a new video metadata row.
exports.create = (videoData) => {
  const stmt = db.prepare(
    'INSERT INTO videos (id, title, originalUrl, filename, thumbnailUrl, createdAt, width, height) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  return stmt.run(
    videoData.id,
    videoData.title,
    videoData.originalUrl,
    videoData.filename,
    videoData.thumbnailUrl,
    videoData.createdAt,
    videoData.width,
    videoData.height
  );
};

// Delete a video row by UUID.
exports.delete = (id) => {
  const stmt = db.prepare('DELETE FROM videos WHERE id = ?');
  return stmt.run(id);
};

// Fetch video and thumbnail paths for orphan file cleanup.
exports.getAllFilenames = () => {
  const stmt = db.prepare('SELECT filename, thumbnailUrl FROM videos');
  return stmt.all();
};

// Wrap a callback in an atomic SQLite transaction.
exports.transaction = (fn) => {
  return db.transaction(fn);
};
