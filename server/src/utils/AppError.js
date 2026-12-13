/**
 * An operational error with an HTTP status code.
 * Thrown from controllers/middleware and turned into a JSON response by errorHandler.
 */
export class AppError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}
