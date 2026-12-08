// Toast notification component with stack limit and auto-dismiss.
import { $ } from '../utils/dom.js';
import { ICONS } from '../utils/icons.js';

let _container = null;
const MAX_TOASTS = 3;

const ICON_MAP = {
  success: ICONS.success,
  error: ICONS.error,
  info: ICONS.info,
};

// Cache the toast container element.
export function initToast() {
  _container = $('toast-container');
}

// Display a toast notification for `duration` ms (<= 0 stays open).
export function showToast(message, type = 'info', duration = 4000) {
  if (!_container) _container = $('toast-container');
  if (!_container) return;

  _enforceMaxToasts();

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const icon = document.createElement('div');
  icon.className = 'toast-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = ICON_MAP[type] || ICONS.info;

  // Render message as text so server/video-provided strings cannot inject markup.
  const content = document.createElement('div');
  content.className = 'toast-content';
  content.textContent = String(message ?? '');

  toast.append(icon, content);

  _container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));

  if (duration > 0) {
    setTimeout(() => _removeToast(toast), duration);
  }
}

// Fade out and remove a toast from the DOM.
function _removeToast(toast) {
  if (!toast || !toast.parentNode) return;
  toast.classList.remove('show');
  setTimeout(() => {
    if (toast.parentNode) toast.remove();
  }, 250);
}

// Evict the oldest toast when at capacity.
function _enforceMaxToasts() {
  const toasts = _container.querySelectorAll('.toast');
  if (toasts.length >= MAX_TOASTS) {
    _removeToast(toasts[0]);
  }
}
