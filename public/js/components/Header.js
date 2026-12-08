// Header counters and throttled active download progress panel.
import { $ } from '../utils/dom.js';
import { normalizeSpaces, stripAllPercents, formatSpeed, formatEta } from '../utils/format.js';
import { getState, subscribe } from '../state/store.js';

let _downloadingCountEl;
let _completedCountEl;
let _progressContainer;
let _progressFill;
let _progressText;
let _progressPercentText;

const HIDE_DELAY_MS = 300;
const THROTTLE_MS = 16;
const REGRESS_THRESHOLD = 8;

const _p = {
  visible: false,
  lastAt: 0,
  lastPercent: null,
  lastBase: '',
  hideTimer: null,
  lastRenderAt: 0,
};

// Show the progress panel.
function _showProgressUI() {
  if (!_progressContainer || _p.visible) return;
  _progressContainer.style.removeProperty('display');
  _progressContainer.classList.add('visible');
  _p.visible = true;
}

// Hide the progress panel and reset bar state after fade-out.
function _hideProgressUI() {
  if (!_progressContainer) return;
  _progressContainer.classList.remove('visible');
  _p.visible = false;
  _p.lastPercent = null;
  _p.lastBase = '';
  _p.lastRenderAt = 0;

  setTimeout(() => {
    if (!_p.visible) {
      _progressFill.style.width = '0%';
      _progressText.textContent = '';
      if (_progressPercentText) _progressPercentText.textContent = '';
    }
  }, 400);
}

// Delay hiding the progress panel once no downloads remain active or queued.
function _scheduleHideIfIdle() {
  if (_p.hideTimer) clearTimeout(_p.hideTimer);

  const downloading = getState('downloadingCount');
  if (downloading > 0) return;

  _p.hideTimer = setTimeout(() => {
    if (getState('downloadingCount') === 0) _hideProgressUI();
  }, HIDE_DELAY_MS);
}

// Render throttled, monotonic progress updates with speed and ETA.
function _setProgress(percent, message, speed, eta) {
  if (!_progressContainer) return;

  const now = Date.now();
  const rawMsg = normalizeSpaces(message || 'Working...');
  const base = stripAllPercents(rawMsg) || 'Working...';

  const n = Number(percent);
  const valid = !(percent === undefined || percent === null || Number.isNaN(n));

  if (!valid) {
    _p.lastAt = now;
    _p.lastPercent = null;
    _p.lastBase = base;

    if (_progressContainer && _p.visible) {
      _progressText.textContent = base;
      if (_progressPercentText) _progressPercentText.textContent = '';
    }
    return;
  }

  let p = Math.max(0, Math.min(100, Math.round(n)));

  // Distinguish a new download sequence from secondary audio stream resets.
  if (_p.lastPercent !== null && p + REGRESS_THRESHOLD < _p.lastPercent) {
    if (now - _p.lastAt > 2000 || _p.lastPercent < 98) {
      _p.lastPercent = null;
      _p.lastBase = '';
      _showProgressUI();
      _progressFill.style.width = '0%';
    } else {
      p = 98;
    }
  }

  if (_p.lastPercent !== null && p < _p.lastPercent) {
    p = _p.lastPercent;
  }

  _p.lastAt = now;
  _p.lastPercent = p;
  _p.lastBase = base;

  if (_p.hideTimer) {
    clearTimeout(_p.hideTimer);
    _p.hideTimer = null;
  }

  if (now - _p.lastRenderAt < THROTTLE_MS) return;
  _p.lastRenderAt = now;

  _showProgressUI();
  _progressFill.style.width = `${p}%`;

  let displayText = base;
  if (speed) {
    const speedStr = formatSpeed(speed);
    const etaStr = formatEta(eta);
    if (speedStr) {
      displayText += ` — ${speedStr}`;
      if (etaStr) displayText += ` (ETA: ${etaStr})`;
    }
  }

  _progressText.textContent = displayText;
  if (_progressPercentText) _progressPercentText.textContent = `${p}%`;
}

// Cache header elements and subscribe to store events.
export function initHeader() {
  _downloadingCountEl = $('downloading-count');
  _completedCountEl = $('completed-count');
  _progressContainer = $('progress-bar-container');
  _progressFill = $('progress-bar-inner');
  _progressText = $('progress-text');
  _progressPercentText = $('progress-text-percent');

  subscribe('status:updated', (state) => {
    _downloadingCountEl.textContent = state.downloadingCount;
    const pill = $('downloading-pill');
    if (pill) pill.classList.toggle('is-active', state.downloadingCount > 0);
    const icon = document.querySelector('.icon-downloading');
    if (icon) {
      if (state.downloadingCount > 0) {
        icon.classList.add('spin-active');
      } else {
        icon.classList.remove('spin-active');
      }
    }
  });

  subscribe('videos:updated', (state) => {
    _completedCountEl.textContent = state.completedCount;
    const libraryCount = $('library-count');
    if (libraryCount) {
      const n = Number(state.completedCount) || 0;
      libraryCount.textContent = `${n} ${n === 1 ? 'video' : 'videos'}`;
    }
  });

  // Show a subtle header border once the page is scrolled.
  const header = $('app-header');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 4);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  subscribe('progress:updated', (state) => {
    _setProgress(state.progressPercent, state.progressMessage, state.speed, state.eta);
  });

  subscribe('progress:idle', () => {
    _scheduleHideIfIdle();
  });

  subscribe('progress:show', () => {
    if (getState('downloadingCount') > 0) _showProgressUI();
  });

  subscribe('progress:hide', () => {
    _hideProgressUI();
  });
}
