// Application entry point: initializes HTTP server, Socket.IO, and startup bootstrap.
const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const config = require('./config');
const { initializeWebSocket } = require('./services/websocket.service');
const bootstrap = require('./utils/bootstrap');

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// Attach WebSocket event handlers before starting the server.
initializeWebSocket(io);

// Run startup checks before accepting HTTP connections.
bootstrap.init().then(() => {
  server.listen(config.port, () => {
    console.log(`[Server] MEDIS running on port ${config.port}`);
  });
});
