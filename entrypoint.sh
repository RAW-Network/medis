#!/bin/sh
# Container entrypoint: align UID/GID, link volumes, tighten permissions, and run as medis
set -e

DATA_DIR="/data"
COOKIES_DIR="/cookies"
APP_DIR="/home/app/medis"
PUID=${PUID:-1000}
PGID=${PGID:-1000}

# Match container user/group IDs to host PUID/PGID
if [ "$(id -u medis)" -ne "$PUID" ]; then
    echo "[Entrypoint] Updating medis user ID to $PUID"
    sed -i "s/^medis:x:[0-9]*/medis:x:$PUID/" /etc/passwd
fi

if [ "$(id -g medis)" -ne "$PGID" ]; then
    echo "[Entrypoint] Updating medis group ID to $PGID"
    sed -i "s/^medis:x:[0-9]*/medis:x:$PGID/" /etc/group
fi

# Ensure volume directories exist
if [ ! -d "$DATA_DIR" ]; then
    mkdir -p "$DATA_DIR"
fi

if [ ! -d "$COOKIES_DIR" ]; then
    mkdir -p "$COOKIES_DIR"
fi

mkdir -p "$DATA_DIR/videos" "$DATA_DIR/thumbnail"

# Symlink app directories to mounted volumes
ln -sfn "$DATA_DIR" "${APP_DIR}/data"
ln -sfn "$COOKIES_DIR" "${APP_DIR}/cookies"

# Align ownership on core directories
if [ "$(stat -c %u "$DATA_DIR")" != "$PUID" ]; then
    echo "[Entrypoint] Warning: $DATA_DIR owner does not match PUID=$PUID."
    echo "[Entrypoint] Fixing permissions for $DATA_DIR (root only)..."
    chown $PUID:$PGID "$DATA_DIR"
    chown $PUID:$PGID "$DATA_DIR/videos" "$DATA_DIR/thumbnail"
fi

if [ "$(stat -c %u "$COOKIES_DIR")" != "$PUID" ]; then
    echo "[Entrypoint] Warning: $COOKIES_DIR owner does not match PUID=$PUID."
    echo "[Entrypoint] Fixing permissions for $COOKIES_DIR (root only)..."
    chown $PUID:$PGID "$COOKIES_DIR"
fi

# Restrict cookie permissions
chmod 700 "$COOKIES_DIR" 2>/dev/null || true
if [ -f "$COOKIES_DIR/cookies.txt" ]; then
    chown $PUID:$PGID "$COOKIES_DIR/cookies.txt"
    chmod 600 "$COOKIES_DIR/cookies.txt"
fi

# Allow medis user to update yt-dlp binary
if [ -f "${APP_DIR}/bin/yt-dlp" ]; then
    chown $PUID:$PGID "${APP_DIR}/bin/yt-dlp"
fi

if [ -d "${APP_DIR}/bin" ]; then
    chown $PUID:$PGID "${APP_DIR}/bin"
fi

# Drop privileges and start the app
exec su-exec medis "$@"
