// Video card builder with lazy thumbnails, modal playback, source link, dual share, and delete actions.
import { el } from '../utils/dom.js';
import { ICONS } from '../utils/icons.js';
import { copyToClipboard } from '../utils/clipboard.js';
import { showToast } from './Toast.js';
import { showConfirmModal } from './Modal.js';
import { deleteVideo } from '../api/client.js';
import { formatBytes, formatDate } from '../utils/format.js';

const SHARE_BTN_HTML = `${ICONS.share}<span>Share</span>${ICONS.chevronDown}`;
const DELETE_BTN_HTML = `${ICONS.trash}<span>Delete</span>`;

// Active floating share popover state (single instance across all cards).
let _activeShareMenu = null;
let _activeShareBtn = null;
let _shareMenuCleanup = null;

// Lazy-load card thumbnails within a 200px vertical viewport margin.
const thumbObserver = new IntersectionObserver(
  (entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const target = entry.target;
        const thumbUrl = target.dataset.thumb;
        if (thumbUrl) {
          target.style.backgroundImage = `url('${thumbUrl}')`;
          delete target.dataset.thumb;
        }
        observer.unobserve(target);
      }
    });
  },
  { rootMargin: '200px 0px' }
);

// Open the fullscreen video player modal for the clicked card.
function _playVideo(event) {
  const placeholder = event.currentTarget;
  const videoSrc = placeholder.dataset.src;
  if (!videoSrc) return;

  event.stopPropagation();
  _closeShareMenu();

  const modal = document.getElementById('video-player-modal');
  const videoPlayer = document.getElementById('video-modal-player');
  const closeBtn = document.getElementById('video-modal-close');

  if (!modal || !videoPlayer) return;

  const previousFocus = document.activeElement;

  videoPlayer.src = videoSrc;
  modal.classList.remove('hidden');
  requestAnimationFrame(() => modal.classList.add('visible'));
  document.body.style.overflow = 'hidden';
  if (closeBtn) closeBtn.focus({ preventScroll: true });

  const closeModal = () => {
    videoPlayer.pause();
    videoPlayer.removeAttribute('src');
    videoPlayer.load();
    document.body.style.overflow = '';
    modal.classList.remove('visible');
    setTimeout(() => {
      modal.classList.add('hidden');
    }, 200);
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus({ preventScroll: true });
    }
    closeBtn.removeEventListener('click', closeModal);
    modal.removeEventListener('click', onOverlayClick);
    document.removeEventListener('keydown', onEsc);
  };

  const onEsc = (e) => {
    if (e.key === 'Escape') closeModal();
  };

  const onOverlayClick = (e) => {
    if (e.target === modal) closeModal();
  };

  closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', onOverlayClick);
  document.addEventListener('keydown', onEsc);
}

// Derive resolution badge text from the video's shorter dimension.
function _getResolutionLabel(width, height) {
  if (!width || !height) return '';
  const minSide = Math.min(width, height);
  if (minSide >= 2160) return '4K';
  if (minSide >= 1440) return '2K';
  if (minSide >= 1080) return '1080p';
  if (minSide >= 720) return '720p';
  return 'SD';
}

// Allow only HTTP/HTTPS URLs for external video source links.
function _getSafeExternalUrl(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch (_e) {
    return null;
  }
}

// Build a clean .mp4 filename from the video title with fallback to stored filename.
function _buildVideoFilename(video) {
  const rawTitle = String(video.title || '')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);

  if (!rawTitle) {
    return video.filename || 'video.mp4';
  }
  return rawTitle.toLowerCase().endsWith('.mp4') ? rawTitle : `${rawTitle}.mp4`;
}

// Trigger a browser file download via a temporary anchor element.
function _triggerBrowserDownload(url, filename) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// Check synchronously whether Web Share API file sharing is supported for MP4 files.
function _canNativeShareVideoFile() {
  try {
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
      return false;
    }
    const probe = new File([], 'video.mp4', { type: 'video/mp4' });
    return navigator.canShare({ files: [probe] });
  } catch (_e) {
    return false;
  }
}

// Close the active share popover and detach its window/document listeners.
function _closeShareMenu() {
  if (_shareMenuCleanup) {
    _shareMenuCleanup();
    _shareMenuCleanup = null;
  }
  if (_activeShareMenu) {
    _activeShareMenu.remove();
    _activeShareMenu = null;
  }
  if (_activeShareBtn) {
    _activeShareBtn.classList.remove('open');
    _activeShareBtn.setAttribute('aria-expanded', 'false');
    _activeShareBtn = null;
  }
}

// Copy the MEDIS share page URL (/share/:id) to clipboard.
async function _copyMedisShareLink(video, btn) {
  if (btn.disabled) return;

  const shareLink = `${window.location.origin}/share/${video.id}`;
  try {
    const copied = await copyToClipboard(shareLink);
    if (!copied) throw new Error('copy failed');

    btn.disabled = true;
    btn.classList.add('copied');
    btn.innerHTML = `${ICONS.copied}<span>Copied!</span>`;
    showToast('MEDIS share link copied to clipboard', 'success');

    setTimeout(() => {
      btn.innerHTML = SHARE_BTN_HTML;
      btn.classList.remove('copied');
      btn.disabled = false;
    }, 2000);
  } catch (_e) {
    showToast('Failed to copy link', 'error');
  }
}

// Share the actual .mp4 file via Web Share API, falling back to direct .mp4 download.
async function _shareVideoFile(video, btn) {
  if (btn.disabled) return;

  const streamUrl = `/api/stream/${video.filename}`;
  const downloadName = _buildVideoFilename(video);

  // Skip buffering into memory when native file sharing is not supported.
  if (!_canNativeShareVideoFile()) {
    _triggerBrowserDownload(streamUrl, downloadName);
    showToast('Downloading video file...', 'info');
    return;
  }

  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-inline" aria-hidden="true"></span><span>Preparing</span>';

  try {
    const response = await fetch(streamUrl);
    if (!response.ok) throw new Error(`HTTP error: ${response.status}`);

    const blob = await response.blob();
    const file = new File([blob], downloadName, { type: 'video/mp4' });

    try {
      await navigator.share({
        title: video.title || 'MEDIS Video',
        files: [file],
      });
      showToast('Video shared successfully', 'success');
    } catch (shareErr) {
      // Do not treat user dismissal of the native share sheet as an error.
      if (shareErr && shareErr.name === 'AbortError') return;

      // Fall back to downloading the fetched blob if OS share fails or gesture expires.
      const blobUrl = URL.createObjectURL(blob);
      _triggerBrowserDownload(blobUrl, downloadName);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      showToast('Direct share unavailable, downloading video instead', 'info');
    }
  } catch (_err) {
    showToast('Failed to prepare video for sharing', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = SHARE_BTN_HTML;
  }
}

// Open a floating share popover anchored to the clicked Share button.
function _openShareMenu(video, anchorBtn) {
  _closeShareMenu();

  const menu = el('div', {
    className: 'share-menu-popover',
    attrs: { role: 'menu' },
  });

  const videoActionLabel = _canNativeShareVideoFile() ? 'Share Video' : 'Download MP4';

  const shareVideoItem = el('button', {
    className: 'share-menu-item',
    attrs: {
      type: 'button',
      role: 'menuitem',
      title: 'Share or download video',
    },
    html: `${ICONS.video}<span>${videoActionLabel}</span>`,
  });

  const shareLinkItem = el('button', {
    className: 'share-menu-item',
    attrs: {
      type: 'button',
      role: 'menuitem',
      title: 'Share MEDIS embeded link',
    },
    html: `${ICONS.link}<span>Copy Link</span>`,
  });

  shareVideoItem.addEventListener('click', (e) => {
    e.stopPropagation();
    _closeShareMenu();
    _shareVideoFile(video, anchorBtn);
  });

  shareLinkItem.addEventListener('click', (e) => {
    e.stopPropagation();
    _closeShareMenu();
    _copyMedisShareLink(video, anchorBtn);
  });

  menu.append(shareVideoItem, shareLinkItem);
  document.body.appendChild(menu);

  // Position popover aligned to the Share button, flipping above if near viewport bottom.
  const btnRect = anchorBtn.getBoundingClientRect();
  const minWidth = Math.max(144, Math.round(btnRect.width));
  menu.style.minWidth = `${minWidth}px`;

  const menuRect = menu.getBoundingClientRect();
  const gap = 6;
  const edgePad = 10;

  let isAbove = false;
  let top = btnRect.bottom + gap;
  if (top + menuRect.height + edgePad > window.innerHeight && btnRect.top - menuRect.height - gap >= edgePad) {
    top = btnRect.top - menuRect.height - gap;
    isAbove = true;
  }

  let left = btnRect.left;
  if (left + menuRect.width + edgePad > window.innerWidth) {
    left = btnRect.right - menuRect.width;
  }
  if (left < edgePad) {
    left = edgePad;
  }

  menu.style.top = `${top}px`;
  menu.style.left = `${left}px`;
  if (isAbove) menu.classList.add('from-bottom');

  _activeShareMenu = menu;
  _activeShareBtn = anchorBtn;
  anchorBtn.classList.add('open');
  anchorBtn.setAttribute('aria-expanded', 'true');

  requestAnimationFrame(() => menu.classList.add('visible'));

  const onDocClick = (e) => {
    if (!menu.contains(e.target) && !anchorBtn.contains(e.target)) {
      _closeShareMenu();
    }
  };

  const onEsc = (e) => {
    if (e.key === 'Escape') _closeShareMenu();
  };

  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onEsc);
  window.addEventListener('scroll', _closeShareMenu, true);
  window.addEventListener('resize', _closeShareMenu);

  _shareMenuCleanup = () => {
    document.removeEventListener('click', onDocClick);
    document.removeEventListener('keydown', onEsc);
    window.removeEventListener('scroll', _closeShareMenu, true);
    window.removeEventListener('resize', _closeShareMenu);
  };
}

// Create a small metadata item (icon + text).
function _createMetaItem(icon, text, attrs = {}) {
  const item = el('li', { className: 'card-meta-item', attrs });
  item.innerHTML = icon;
  item.appendChild(document.createTextNode(text));
  return item;
}

// Create a video card DOM node from a video metadata object.
export function createVideoCard(video) {
  const titleText = video.title || 'Untitled Video';

  const card = el('article', {
    className: 'video-card',
    attrs: { id: `video-card-${video.id}` },
    dataset: { videoId: video.id },
  });

  // Thumbnail (click/Enter to play in modal).
  const thumbWrapper = el('div', { className: 'card-thumb' });

  const placeholder = el('button', {
    className: 'card-play',
    attrs: { type: 'button', 'aria-label': `Play ${titleText}` },
    dataset: { src: `/api/stream/${video.filename}` },
  });

  if (video.thumbnailUrl && video.thumbnailUrl.trim() !== '') {
    placeholder.dataset.thumb = video.thumbnailUrl;
    thumbObserver.observe(placeholder);
  } else {
    placeholder.classList.add('no-thumbnail');
  }

  const playIcon = el('span', { className: 'card-play-icon', html: ICONS.play });
  placeholder.appendChild(playIcon);
  placeholder.addEventListener('click', _playVideo);

  const badgesContainer = el('div', { className: 'card-badges' });
  const resLabel = _getResolutionLabel(video.width, video.height);
  if (resLabel) {
    const resBadge = el('span', {
      className: 'badge-res',
      text: resLabel,
      attrs: { title: `${video.width}×${video.height}` },
    });
    badgesContainer.appendChild(resBadge);
  }

  thumbWrapper.append(placeholder, badgesContainer);

  // Body: title, metadata, actions.
  const info = el('div', { className: 'card-body' });
  const title = el('h3', {
    className: 'card-title',
    text: titleText,
    attrs: { title: titleText },
  });

  const metaRow = el('div', { className: 'card-meta' });
  const metaList = el('ul', { className: 'card-meta-list' });

  const dateText = formatDate(video.createdAt);
  if (dateText) {
    metaList.append(_createMetaItem(ICONS.calendar, dateText, { title: 'Downloaded on' }));
  }

  const sizeText = formatBytes(video.fileSize);
  if (sizeText) {
    metaList.append(_createMetaItem(ICONS.hardDrive, sizeText, { title: 'File size' }));
  }

  metaRow.append(metaList);

  // Add link to the original downloaded video source when URL is valid.
  const safeOriginalUrl = _getSafeExternalUrl(video.originalUrl);
  if (safeOriginalUrl) {
    const sourceLink = el('a', {
      className: 'card-source-link',
      html: `<span>Source</span>${ICONS.externalLink}`,
      attrs: {
        href: safeOriginalUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        title: 'Open original video link',
        'aria-label': `Open original source of ${titleText}`,
      },
    });
    sourceLink.addEventListener('click', (e) => e.stopPropagation());
    metaRow.append(sourceLink);
  }

  const actionsRow = el('div', { className: 'card-actions' });
  const shareBtn = _createShareButton(video);
  const deleteBtn = _createDeleteButton(video);
  actionsRow.append(shareBtn, deleteBtn);

  info.append(title, metaRow, actionsRow);
  card.append(thumbWrapper, info);

  return card;
}

// Create the Share button that toggles the Share Video / Share Link menu.
function _createShareButton(video) {
  const btn = el('button', {
    className: 'btn-action btn-share',
    html: SHARE_BTN_HTML,
    attrs: {
      title: 'Share Video or MEDIS Link',
      type: 'button',
      'aria-haspopup': 'menu',
      'aria-expanded': 'false',
    },
  });

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (btn.disabled) return;

    if (_activeShareBtn === btn) {
      _closeShareMenu();
    } else {
      _openShareMenu(video, btn);
    }
  });

  return btn;
}

// Create the Delete button that confirms via modal and calls the delete API.
function _createDeleteButton(video) {
  const btn = el('button', {
    className: 'btn-action btn-delete',
    html: DELETE_BTN_HTML,
    attrs: { title: 'Delete Video', type: 'button' },
  });

  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    _closeShareMenu();

    const confirmed = await showConfirmModal(video);
    if (!confirmed) return;

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-inline" aria-hidden="true"></span><span>Deleting</span>';

    try {
      await deleteVideo(video.id);
      showToast('Video deleted successfully', 'success');
    } catch (error) {
      showToast(error.message || 'Failed to delete video', 'error');
      btn.disabled = false;
      btn.innerHTML = DELETE_BTN_HTML;
    }
  });

  return btn;
}
