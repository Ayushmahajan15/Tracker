const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

// Requests that match no route.
function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// One place that turns every error into a consistent JSON shape:
// { error: { message, details? } }
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = 500;
  let message = 'Internal server error';
  let details;

  if (err instanceof ApiError) {
    status = err.statusCode;
    message = err.message;
    details = err.details;
  } else if (err instanceof mongoose.Error.ValidationError) {
    // Mongoose schema validation failed: report each invalid field.
    status = 400;
    message = 'Validation failed';
    details = Object.fromEntries(
      Object.entries(err.errors).map(([field, e]) => [field, e.message])
    );
  } else if (err instanceof mongoose.Error.CastError) {
    // e.g. appliedDate: "not-a-date"
    status = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err.type === 'entity.parse.failed') {
    // Malformed JSON body (thrown by express.json()).
    status = 400;
    message = 'Malformed JSON in request body';
  }

  if (status === 500 && process.env.NODE_ENV !== 'test') {
    console.error(err);
  }

  res.status(status).json({ error: details ? { message, details } : { message } });
}

module.exports = { notFound, errorHandler };
