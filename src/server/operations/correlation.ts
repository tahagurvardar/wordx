import { randomUUID } from "node:crypto";

const SAFE_CORRELATION_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{7,63}$/;

export function isSafeCorrelationId(value: string | null | undefined): value is string {
  return typeof value === "string" && SAFE_CORRELATION_ID.test(value);
}

export function correlationIdFromHeaders(headers: Headers): string {
  const incoming = headers.get("x-request-id");
  return isSafeCorrelationId(incoming) ? incoming : randomUUID();
}
