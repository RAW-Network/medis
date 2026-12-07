// Input validation helpers for URLs, playlists, and UUIDs.
const { URL } = require('url');

// Validate HTTP/HTTPS URLs and block loopback or private network hosts.
exports.isValidUrl = (urlString) => {
  try {
    const parsedUrl = new URL(urlString);

    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return false;
    }

    const { hostname } = parsedUrl;
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname === '[::1]' ||
      hostname === '[::]' ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('10.') ||
      hostname.startsWith('172.') ||
      hostname.startsWith('169.254.') ||
      hostname.startsWith('[fc') ||
      hostname.startsWith('[fd') ||
      hostname.startsWith('[fe80:')
    ) {
      return false;
    }

    return true;
  } catch (error) {
    return false;
  }
};

// Check whether a URL points to a playlist.
exports.isPlaylistUrl = (urlString) => {
  try {
    const parsedUrl = new URL(urlString);
    const playlistRegex = /(\?|&)list=|(\/playlists\/)/;
    return playlistRegex.test(parsedUrl.search) || playlistRegex.test(parsedUrl.pathname);
  } catch (error) {
    return false;
  }
};

// Check standard UUID format.
exports.isUuid = (uuid) => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
};
