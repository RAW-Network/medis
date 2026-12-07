// Footer component displaying cached and live MEDIS / yt-dlp versions.
import { $ } from '../utils/dom.js';
import { fetchVersion } from '../api/client.js';

const CACHE_KEY = 'medis_versions';

// Restore cached version info immediately, then refresh from the API.
export function initFooter() {
  const ytdlpEl = $('ytdlp-version');
  const medisEl = $('medis-version');

  const cached = localStorage.getItem(CACHE_KEY);
  if (cached) {
    try {
      const data = JSON.parse(cached);
      if (ytdlpEl) ytdlpEl.textContent = data.ytdlp;
      if (medisEl) medisEl.textContent = data.medis;
    } catch (_e) {
      // Ignore corrupted cache entries.
    }
  }

  _fetchAndDisplay(ytdlpEl, medisEl);
}

// Fetch latest version info and update both DOM and localStorage.
async function _fetchAndDisplay(ytdlpEl, medisEl) {
  try {
    const data = await fetchVersion();
    if (ytdlpEl) ytdlpEl.textContent = data.ytdlp || 'unknown';
    if (medisEl) medisEl.textContent = data.medis || 'unknown';
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch (_e) {
    // Keep cached values or default loading text on failure.
  }
}
