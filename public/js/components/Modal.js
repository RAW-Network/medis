// Promise-based delete confirmation modal with video thumbnail and metadata preview.
import { $, el } from '../utils/dom.js';
import { ICONS } from '../utils/icons.js';
import { formatBytes, formatDate, formatDuration } from '../utils/format.js';

let _overlay;
let _closeBtn;
let _preview;
let _thumbImg;
let _thumbFallback;
let _durationEl;
let _videoTitle;
let _videoMeta;
let _cancelBtn;
let _confirmBtn;

// Cache modal DOM references.
export function initModal() {
  _overlay = $('confirm-modal');
  _closeBtn = $('modal-close-btn');
  _preview = $('modal-video-preview');
  _thumbImg = $('modal-video-thumb-img');
  _thumbFallback = $('modal-video-thumb-fallback');
  _durationEl = $('modal-video-duration');
  _videoTitle = $('modal-video-title');
  _videoMeta = $('modal-video-meta');
  _cancelBtn = $('modal-cancel-btn');
  _confirmBtn = $('modal-confirm-btn');
}

// Build a single metadata item (icon + text) for the preview card.
function _createMetaItem(iconHtml, text) {
  const item = el('span', { className: 'modal-video-meta-item' });
  item.innerHTML = iconHtml;
  const label = document.createElement('span');
  label.textContent = text;
  item.appendChild(label);
  return item;
}

// Populate the preview card thumbnail, duration badge, title, and metadata row.
function _renderPreview(videoOrTitle) {
  const video =
    videoOrTitle && typeof videoOrTitle === 'object'
      ? videoOrTitle
      : { title: videoOrTitle };

  const title = String(video.title || 'Untitled Video').trim();
  _videoTitle.textContent = title;
  _videoTitle.title = title;

  // Thumbnail image with clean fallback if missing or broken.
  const thumbUrl = typeof video.thumbnailUrl === 'string' ? video.thumbnailUrl.trim() : '';
  _thumbImg.onerror = null;
  if (thumbUrl) {
    _thumbImg.src = thumbUrl;
    _thumbImg.classList.remove('hidden');
    _thumbFallback.classList.add('hidden');
    _thumbImg.onerror = () => {
      _thumbImg.classList.add('hidden');
      _thumbFallback.classList.remove('hidden');
    };
  } else {
    _thumbImg.removeAttribute('src');
    _thumbImg.classList.add('hidden');
    _thumbFallback.classList.remove('hidden');
  }

  // Duration overlay badge on top-right of thumbnail.
  _durationEl.textContent = formatDuration(video.duration);

  // Date & file size metadata items.
  _videoMeta.innerHTML = '';
  const dateText = formatDate(video.createdAt);
  const sizeText = formatBytes(video.fileSize);

  if (dateText) {
    _videoMeta.appendChild(_createMetaItem(ICONS.calendar, dateText));
  }
  if (dateText && sizeText) {
    _videoMeta.appendChild(
      el('span', { className: 'modal-video-meta-sep', text: '•', attrs: { 'aria-hidden': 'true' } })
    );
  }
  if (sizeText) {
    _videoMeta.appendChild(_createMetaItem(ICONS.file, sizeText));
  }
  _videoMeta.classList.toggle('hidden', !dateText && !sizeText);

  if (_preview) {
    _preview.classList.toggle('hidden', !title && !thumbUrl && !dateText && !sizeText);
  }
}

// Open the delete confirmation modal and resolve true (confirm) or false (cancel).
export function showConfirmModal(videoOrTitle) {
  return new Promise((resolve) => {
    _renderPreview(videoOrTitle);

    const previousFocus = document.activeElement;
    const focusables = [_closeBtn, _cancelBtn, _confirmBtn].filter(Boolean);
    let settled = false;

    _overlay.classList.remove('hidden');
    void _overlay.offsetWidth;
    _overlay.classList.add('visible');
    _cancelBtn.focus({ preventScroll: true });
    document.body.style.overflow = 'hidden';

    const cleanup = () => {
      _overlay.removeEventListener('click', onOverlayClick);
      document.removeEventListener('keydown', onKeyDown);
      if (_closeBtn) _closeBtn.onclick = null;
      _cancelBtn.onclick = null;
      _confirmBtn.onclick = null;
    };

    const close = (ok) => {
      if (settled) return;
      settled = true;
      cleanup();

      _overlay.classList.remove('visible');
      document.body.style.overflow = '';
      setTimeout(() => {
        _overlay.classList.add('hidden');
        if (previousFocus && typeof previousFocus.focus === 'function') {
          previousFocus.focus();
        }
        resolve(ok);
      }, 120);
    };

    const onOverlayClick = (e) => {
      if (e.target === _overlay) close(false);
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        close(false);
        return;
      }
      // Keep keyboard focus trapped within the dialog controls.
      if (e.key === 'Tab' && focusables.length > 0) {
        e.preventDefault();
        const idx = focusables.indexOf(document.activeElement);
        const dir = e.shiftKey ? -1 : 1;
        const nextIdx = idx === -1 ? 0 : (idx + dir + focusables.length) % focusables.length;
        focusables[nextIdx].focus();
      }
    };

    _overlay.addEventListener('click', onOverlayClick);
    document.addEventListener('keydown', onKeyDown);

    if (_closeBtn) _closeBtn.onclick = () => close(false);
    _cancelBtn.onclick = () => close(false);
    _confirmBtn.onclick = () => close(true);
  });
}
