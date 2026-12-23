import ApiError from '../utils/ApiError.js';

export const notFoundHandler = (req, _res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

export const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors || [];

  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    const labelMap = {
      email: 'Email address',
      username: 'Username',
      roomCode: 'Room code',
      participantPairKey: 'Conversation',
    };
    const label = labelMap[duplicateField] || duplicateField;
    message = `${label} already exists.`;
    errors = [{ field: duplicateField, message }];
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    errors = Object.values(err.errors).map((val) => ({
      field: val.path,
      message: val.message,
    }));
    message = errors[0]?.message || 'Validation error';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = err.name === 'TokenExpiredError' ? 'Token expired.' : 'Invalid token.';
  } else if (err.message && err.message.includes('not allowed by CORS')) {
    statusCode = 403;
  }

  const responsePayload = {
    success: false,
    message,
  };

  if (errors.length > 0) {
    responsePayload.errors = errors;
  }

  if (process.env.NODE_ENV === 'development' && statusCode >= 500) {
    responsePayload.stack = err.stack;
  }

  res.status(statusCode).json(responsePayload);
};
