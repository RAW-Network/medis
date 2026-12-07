# Stage 1: build native dependencies and prune devDependencies
FROM node:24-alpine AS builder

WORKDIR /app

# Build tools required for better-sqlite3
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm ci
RUN npm prune --production

# Stage 2: minimal production runtime image
FROM node:24-alpine AS runner

ENV NODE_ENV=production
ENV APP_DIR=/home/app/medis

# Non-root user for running the app
RUN addgroup -S medis && adduser -S medis -G medis

# Runtime dependencies for yt-dlp, ffmpeg muxing, and signal handling
RUN apk add --no-cache \
    python3 \
    ffmpeg \
    dumb-init \
    su-exec \
    ca-certificates

WORKDIR ${APP_DIR}

COPY --from=builder /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY public ./public
COPY entrypoint.sh ./entrypoint.sh

# Download yt-dlp binary and set directory permissions
RUN mkdir -p bin cookies \
    && wget -qO bin/yt-dlp https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp \
    && chmod a+rx bin/yt-dlp \
    && chmod +x ./entrypoint.sh \
    && chown -R medis:medis ${APP_DIR}

ENV PATH="${APP_DIR}/bin:$PATH"

EXPOSE 3000

ENTRYPOINT ["/usr/bin/dumb-init", "--", "./entrypoint.sh"]
CMD ["node", "src/index.js"]
