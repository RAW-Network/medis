// Express app configuration: middlewares, static mounts, API routes, and error handling.
const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config');
const videoRoutes = require('./api/routes/video.routes');
const miscRoutes = require('./api/routes/misc.routes');
const errorHandler = require('./api/middlewares/errorHandler');

const app = express();

// Core request middlewares.
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static assets and local media storage.
app.use(express.static(path.resolve(__dirname, '../public')));
app.use('/videos', express.static(config.videosPath));
app.use('/thumbnails', express.static(config.thumbnailsPath));

// API and share page routes.
app.use('/api', videoRoutes);
app.use('/', miscRoutes);

// Global error handler (must be registered last).
app.use(errorHandler);

module.exports = app;
