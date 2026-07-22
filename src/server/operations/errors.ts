export type OperationalErrorCategory =
  | "VALIDATION"
  | "AUTHENTICATION"
  | "AUTHORIZATION"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "DATABASE_UNAVAILABLE"
  | "EMAIL_PROVIDER_UNAVAILABLE"
  | "CONFIGURATION"
  | "EXTERNAL_PROVIDER"
  | "INTERNAL";

export class OperationalError extends Error {
  constructor(
    public readonly category: OperationalErrorCategory,
    message: string,
    public readonly retryable = false,
    public readonly safeMetadata: Readonly<Record<string, string | number | boolean>> = {},
  ) {
    super(message);
    this.name = "OperationalError";
  }
}

export function errorCategory(error: unknown): OperationalErrorCategory {
  return error instanceof OperationalError ? error.category : "INTERNAL";
}
