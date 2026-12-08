// Download URL input form with validation, loading indicator, and cooldown timer.
import { $ } from '../utils/dom.js';
import { triggerDownload } from '../api/client.js';
import { showToast } from './Toast.js';

let _input;
let _btn;
let _loading;

const COOLDOWN_MS = 3000;
let _cooldownTimer = null;

// Submit the entered URL to the download API.
async function _handleDownload() {
  const url = _input.value.trim();
  if (!url) {
    showToast('Please enter a video URL', 'error');
    _input.focus();
    return;
  }

  _btn.disabled = true;
  _btn.classList.add('is-loading');
  _btn.setAttribute('aria-busy', 'true');
  _loading.classList.remove('hidden');

  try {
    const result = await triggerDownload(url);
    showToast(result.message || 'Queued', 'info');
    _input.value = '';
    _startCooldown();
  } catch (error) {
    showToast(error.message, 'error');
    _btn.disabled = false;
  } finally {
    _btn.classList.remove('is-loading');
    _btn.removeAttribute('aria-busy');
    _loading.classList.add('hidden');
  }
}

// Temporarily disable the submit button with a countdown after queuing a URL.
function _startCooldown() {
  if (_cooldownTimer) clearInterval(_cooldownTimer);

  let remaining = COOLDOWN_MS;
  _btn.classList.add('cooldown');
  _btn.querySelector('span').textContent = `Wait ${Math.ceil(remaining / 1000)}s`;

  _cooldownTimer = setInterval(() => {
    remaining -= 1000;
    if (remaining <= 0) {
      clearInterval(_cooldownTimer);
      _cooldownTimer = null;
      _btn.disabled = false;
      _btn.classList.remove('cooldown');
      _btn.querySelector('span').textContent = 'Download';
    } else {
      _btn.querySelector('span').textContent = `Wait ${Math.ceil(remaining / 1000)}s`;
    }
  }, 1000);
}

// Cache form elements and bind click and Enter-key listeners.
export function initDownloadForm() {
  _input = $('video-url');
  _btn = $('download-btn');
  _loading = $('loading-indicator');

  _btn.addEventListener('click', _handleDownload);
  _input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !_btn.disabled) _handleDownload();
  });
}
