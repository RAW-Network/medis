// In-memory FIFO download queue and active job counter.
const pendingQueue = [];
let activeDownloads = 0;

// Add a download job to the end of the queue.
exports.add = (item) => {
  pendingQueue.push({ url: item.url, jobId: item.jobId });
};

// Dequeue the next pending job, or return null if empty.
exports.next = () => {
  if (pendingQueue.length === 0) return null;
  return pendingQueue.shift();
};

// Check whether the pending queue is empty.
exports.isEmpty = () => {
  return pendingQueue.length === 0;
};

// Check if adding incomingCount jobs would exceed maxLimit (null = unlimited).
exports.isFull = (maxLimit, incomingCount = 1) => {
  if (!maxLimit) return false;
  return (activeDownloads + pendingQueue.length + incomingCount) > maxLimit;
};

// Increment active download count.
exports.incrementActive = () => {
  activeDownloads++;
};

// Decrement active download count without dropping below zero.
exports.decrementActive = () => {
  activeDownloads = Math.max(0, activeDownloads - 1);
};

// Return current active and queued counts.
exports.getStats = () => {
  return {
    active: activeDownloads,
    queued: pendingQueue.length,
  };
};

// Check whether any download is currently running.
exports.hasActiveDownloads = () => {
  return activeDownloads > 0;
};
