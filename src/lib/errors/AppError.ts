export class AppError extends Error {
  readonly code: string;
  readonly retryable: boolean;
  readonly cause?: unknown;
  constructor(code: string, message: string, options: { cause?: unknown; retryable?: boolean } = {}) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.cause = options.cause;
    this.retryable = options.retryable ?? false;
  }
}
