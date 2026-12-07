// Lightweight pub/sub global state store.
const _listeners = {};

const _state = {
  videos: [],
  downloadingCount: 0,
  completedCount: 0,
  versions: { medis: 'loading...', ytdlp: 'loading...' },
};

// Get a single state property or a shallow copy of the full state.
export function getState(key) {
  if (key !== undefined) return _state[key];
  return { ..._state };
}

// Merge partial updates into state and notify subscribers of `event`.
export function setState(event, partial) {
  Object.assign(_state, partial);
  _emit(event);
}

// Subscribe to a store event; returns an unsubscribe function.
export function subscribe(event, callback) {
  if (!_listeners[event]) _listeners[event] = [];
  _listeners[event].push(callback);
  return () => {
    _listeners[event] = _listeners[event].filter((cb) => cb !== callback);
  };
}

// Invoke all handlers registered for `event`.
function _emit(event) {
  const handlers = _listeners[event];
  if (!handlers) return;

  for (const fn of handlers) {
    try {
      fn(_state);
    } catch (e) {
      console.error(`[Store] Error in ${event} handler:`, e);
    }
  }
}
