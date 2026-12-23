import { ZodError } from 'zod';
import ApiError from '../utils/ApiError.js';

/**
 * Recursively strips keys starting with '$' or containing '.' to mitigate NoSQL operator injection.
 */
const stripDangerousKeys = (value) => {
  if (Array.isArray(value)) {
    return value.map(stripDangerousKeys);
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const cleaned = {};
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      cleaned[key] = stripDangerousKeys(val);
    }
    return cleaned;
  }
  return value;
};

export const sanitizeRequest = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = stripDangerousKeys(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = stripDangerousKeys(req.params);
  }
  next();
};

export const validate = (schemas) => (req, _res, next) => {
  try {
    if (schemas.params) {
      req.params = schemas.params.parse(req.params);
    }
    if (schemas.query) {
      req.query = schemas.query.parse(req.query);
    }
    if (schemas.body) {
      req.body = schemas.body.parse(req.body);
    }
    return next();
  } catch (err) {
    if (err instanceof ZodError) {
      const formattedErrors = err.errors.map((issue) => ({
        field: issue.path.join('.') || 'request',
        message: issue.message,
      }));
      return next(
        new ApiError(
          400,
          formattedErrors[0]?.message || 'Validation failed.',
          formattedErrors
        )
      );
    }
    return next(err);
  }
};
