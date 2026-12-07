// Socket.IO broadcast service for real-time queue and library updates.
const videoService = require('./video.service');

let ioInstance = null;
let activeDownloads = 0;
let downloadQueueSize = 0;

// Bind Socket.IO instance and send current queue status on client connect.
exports.initializeWebSocket = (io) => {
  ioInstance = io;

  io.on('connection', (socket) => {
    socket.emit(
      'message',
      JSON.stringify({ type: 'status', activeDownloads, queueSize: downloadQueueSize })
    );
  });
};

// Broadcast a JSON event payload to all connected clients.
exports.broadcast = (data) => {
  if (!ioInstance) return;
  ioInstance.emit('message', JSON.stringify(data));
};

// Sync cached download counters and broadcast status update.
exports.updateStatus = (active, queue) => {
  activeDownloads = active;
  downloadQueueSize = queue;
  exports.broadcast({ type: 'status', activeDownloads: active, queueSize: queue });
};

// Reset active download counter and clean orphaned files on server boot.
exports.cleanupOnStartup = async () => {
  console.log('[Startup] Resetting active download counter');
  activeDownloads = 0;

  try {
    await videoService.cleanupOrphanedFiles();
  } catch (err) {
    console.error('[Startup] An error occurred during cleanup:', err);
  }
};
