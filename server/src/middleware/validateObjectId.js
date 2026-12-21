const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

// Rejects a malformed :id before it reaches the database, so the client gets
// a clear 400 instead of a confusing CastError.
function validateObjectId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(ApiError.badRequest(`Invalid id: ${req.params.id}`));
  }
  next();
}

module.exports = validateObjectId;
