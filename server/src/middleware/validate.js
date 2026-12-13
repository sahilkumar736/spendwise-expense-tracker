import { AppError } from '../utils/AppError.js';

/**
 * Validates req[source] against a zod schema and replaces it with the parsed value
 * (so controllers receive trimmed, coerced, defaulted data).
 * Express 5 makes req.query a getter, so parsed query values go on req.validatedQuery.
 */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({
      field: i.path.join('.') || source,
      message: i.message,
    }));
    return next(new AppError(400, 'Validation failed', details));
  }
  if (source === 'query') req.validatedQuery = result.data;
  else req[source] = result.data;
  next();
};
