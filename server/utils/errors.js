export class AppError extends Error {
  /**
   * @param {string} message
   * @param {number} [status]
   * @param {string} [code]
   * @param {unknown} [details]
   */
  constructor(message, status = 500, code = "INTERNAL_ERROR", details = undefined) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    this.code = code;
    this.details = details;
    this.isOperational = status < 500;
  }
}

export class ValidationError extends AppError {
  /**
   * @param {string} message
   * @param {unknown} [details]
   */
  constructor(message = "Invalid request parameters", details = undefined) {
    super(message, 400, "VALIDATION_ERROR", details);
  }
}

export class AuthenticationError extends AppError {
  /** @param {string} [message] */
  constructor(message = "Authentication required") {
    super(message, 401, "AUTHENTICATION_ERROR");
  }
}

export class AuthorizationError extends AppError {
  /** @param {string} [message] */
  constructor(message = "You do not have permission to perform this action") {
    super(message, 403, "AUTHORIZATION_ERROR");
  }
}

export class NotFoundError extends AppError {
  /** @param {string} [message] */
  constructor(message = "Resource not found") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ServiceUnavailableError extends AppError {
  /** @param {string} [message] */
  constructor(message = "Service temporarily unavailable") {
    super(message, 503, "SERVICE_UNAVAILABLE");
  }
}

export class ExternalServiceError extends AppError {
  /**
   * @param {string} [message]
   * @param {number} [status]
   */
  constructor(message = "Upstream service error", status = 502) {
    super(message, status, "EXTERNAL_SERVICE_ERROR");
  }
}
