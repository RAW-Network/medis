// Video library grid with batch infinite scrolling and real-time sync.
import { $ } from '../utils/dom.js';
import { fetchVideos } from '../api/client.js';
import { setState, subscribe } from '../state/store.js';
import { createVideoCard } from './VideoCard.js';
import { ICONS } from '../utils/icons.js';

let _grid;
let _allVideos = [];
let _displayedCount = 0;
const PAGE_SIZE = 24;
let _scrollObserver = null;
let _sentinel = null;

const EMPTY_HTML = `
  <div class="library-empty">
    <span class="library-state-icon">${ICONS.film}</span>
    <p class="library-state-title">Your library is empty</p>
    <p>Start by downloading a video</p>
  </div>`;
const ERROR_HTML = `
  <div class="library-error" role="alert">
    <span class="library-state-icon">${ICONS.alert}</span>
    <p class="library-state-title">Failed to load video library</p>
    <p>Check that the MEDIS server is running, then reload the page</p>
  </div>`;

// Publish library video count to the store.
function _publishStats(extra = {}) {
  setState('videos:updated', {
    ...extra,
    completedCount: _allVideos.length,
  });
}

// Render the next batch of video cards above the scroll sentinel.
function _appendNextBatch() {
  if (_displayedCount >= _allVideos.length) return;

  const nextBatch = _allVideos.slice(_displayedCount, _displayedCount + PAGE_SIZE);
  const fragment = document.createDocumentFragment();
  nextBatch.forEach((video) => {
    fragment.appendChild(createVideoCard(video));
  });

  if (_sentinel && _sentinel.parentNode === _grid) {
    _grid.insertBefore(fragment, _sentinel);
  } else {
    _grid.appendChild(fragment);
  }

  _displayedCount += nextBatch.length;

  if (_displayedCount >= _allVideos.length && _sentinel) {
    _sentinel.style.display = 'none';
  } else if (_sentinel) {
    _sentinel.style.display = 'block';
  }
}

// Observe a bottom sentinel element to trigger incremental batch loading.
function _setupSentinel() {
  if (!_sentinel) {
    _sentinel = document.createElement('div');
    _sentinel.id = 'library-scroll-sentinel';
    _sentinel.style.height = '20px';
    _sentinel.style.gridColumn = '1 / -1';
  }

  _grid.appendChild(_sentinel);

  if (_scrollObserver) {
    _scrollObserver.disconnect();
  }

  _scrollObserver = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting) {
        _appendNextBatch();
      }
    },
    { rootMargin: '300px' }
  );

  _scrollObserver.observe(_sentinel);
}

// Reset grid DOM and render either empty state or first batch.
function _renderVideos(videos) {
  _allVideos = videos || [];
  _displayedCount = 0;
  _grid.innerHTML = '';
  _grid.setAttribute('aria-busy', 'false');

  if (_allVideos.length === 0) {
    _grid.innerHTML = EMPTY_HTML;
    return;
  }

  _setupSentinel();
  _appendNextBatch();
}

// Prepend a newly completed download to the top of the grid.
function _prependVideo(state) {
  const video = state.newVideo;
  if (!video || !video.id) return;

  if (document.getElementById(`video-card-${video.id}`)) return;

  const emptyMsg = _grid.querySelector('.library-empty');
  if (emptyMsg) emptyMsg.remove();

  _allVideos.unshift(video);
  _displayedCount++;

  const card = createVideoCard(video);
  _grid.insertBefore(card, _grid.firstChild);

  _publishStats();
}

// Animate and remove a deleted video card from the grid.
function _handleVideoDeleted(state) {
  const videoId = state.deletedVideoId;
  if (!videoId) return;

  _allVideos = _allVideos.filter((v) => v.id !== videoId);

  const card = document.getElementById(`video-card-${videoId}`);
  if (card) {
    card.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
    card.style.opacity = '0';
    card.style.transform = 'scale(0.96)';
    card.style.pointerEvents = 'none';

    setTimeout(() => {
      card.remove();
      _displayedCount = Math.max(0, _displayedCount - 1);
      _publishStats();

      if (_allVideos.length === 0) {
        _grid.innerHTML = EMPTY_HTML;
      }
    }, 250);
  } else {
    _publishStats();
  }
}

// Fetch the video library from the backend and render it.
export async function refreshVideos() {
  try {
    const videos = await fetchVideos();
    _renderVideos(videos);
    _publishStats({ videos });
  } catch (_error) {
    _grid.innerHTML = ERROR_HTML;
    _grid.setAttribute('aria-busy', 'false');
  }
}

// Initialize grid reference, store subscriptions, and initial fetch.
export function initVideoLibrary() {
  _grid = $('video-list');

  subscribe('video:prepend', _prependVideo);
  subscribe('video:deleted', _handleVideoDeleted);

  refreshVideos();
}
