// Simple in-memory key-value cache with TTL expiration.
const cache = new Map();

// Store a value that expires after ttl milliseconds.
function set(key, value, ttl) {
  const expires = Date.now() + ttl;
  cache.set(key, { value, expires });
}

// Retrieve a cached value, evicting it if expired.
function get(key) {
  const data = cache.get(key);
  if (!data) {
    return null;
  }

  if (Date.now() > data.expires) {
    cache.delete(key);
    return null;
  }

  return data.value;
}

module.exports = { set, get };
