// Socket.IO client service routing real-time backend events into the store.
import { getState, setState } from '../state/store.js';
import { showToast } from '../components/Toast.js';

let _socket = null;

// Connect to Socket.IO and listen for server messages.
export function connect() {
  _socket = io();

  _socket.on('connect', () => {
    if (getState('downloadingCount') > 0) {
      setState('progress:show', {});
    }
  });

  _socket.on('message', (messageStr) => {
    let data;
    try {
      data = JSON.parse(messageStr);
    } catch (_e) {
      return;
    }

    switch (data.type) {
      case 'status':
        _handleStatus(data);
        break;
      case 'progress':
        setState('progress:updated', {
          progressPercent: data.percent,
          progressMessage: data.message,
          speed: data.speed,
          eta: data.eta,
        });
        break;
      case 'downloadComplete':
        _handleDownloadComplete(data);
        break;
      case 'downloadError':
        showToast(data.message || 'Download error', 'error');
        setState('progress:idle', {});
        break;
      case 'VIDEO_DELETED':
        setState('video:deleted', { deletedVideoId: data.payload.id });
        break;
      default:
        break;
    }
  });
}

// Update active/queued download counters and schedule hiding progress when idle.
function _handleStatus(data) {
  const queued = data.queueSize || 0;
  const active = data.activeDownloads || 0;
  setState('status:updated', { downloadingCount: active + queued });

  if (active === 0 && queued === 0) {
    setState('progress:idle', {});
  }
}

// Notify user, prepend the newly downloaded video card, and hide the progress bar.
function _handleDownloadComplete(data) {
  const title = (data.video && data.video.title) ? data.video.title : 'Completed';
  showToast(`Downloaded: ${title}`, 'success');

  if (data.video && data.video.id) {
    setState('video:prepend', { newVideo: data.video });
  }

  setState('progress:hide', {});
}
