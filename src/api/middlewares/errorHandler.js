// Global Express error handler returning JSON error responses.
function errorHandler(err, req, res, next) {
  console.error('[Global Error Handler]:', err);
  const statusCode = err.statusCode || 500;
  // Expose message only for operational errors; hide internal details otherwise.
  const message = err.isOperational ? err.message : 'Internal Server Error';
  res.status(statusCode).json({
    status: err.status || 'error',
    message,
  });
}

module.exports = errorHandler;
