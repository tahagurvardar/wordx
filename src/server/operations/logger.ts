import type { OperationalErrorCategory } from "./errors";

export type LogLevel = "debug" | "info" | "warn" | "error";
export type LogValue = unknown;

const SENSITIVE_KEY = /(?:password|passcode|secret|token|cookie|authorization|database.?url|api.?key|payload|answer|guess|email|recipient|action.?url)/i;

export function redact(value: LogValue, seen = new WeakSet<object>()): LogValue {
  if (Array.isArray(value)) return value.map((item) => redact(item, seen));
  if (value && typeof value === "object") {
    if (seen.has(value)) return "[Circular]";
    seen.add(value);
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, SENSITIVE_KEY.test(key) ? "[REDACTED]" : redact(child, seen)]));
  }
  return value;
}

export interface LogContext {
  event: string;
  correlationId?: string;
  operation?: string;
  route?: string;
  gameMode?: string;
  resultSource?: string;
  userReference?: string;
  durationMs?: number;
  errorCategory?: OperationalErrorCategory;
  retryable?: boolean;
  [key: string]: unknown;
}

export interface Logger {
  debug(context: LogContext): void;
  info(context: LogContext): void;
  warn(context: LogContext): void;
  error(context: LogContext): void;
}

function write(level: LogLevel, context: LogContext) {
  const entry = redact({ timestamp: new Date().toISOString(), level, ...context });
  const output = process.env.NODE_ENV === "production" ? JSON.stringify(entry) : `[wordx:${level}] ${JSON.stringify(entry)}`;
  if (level === "error" || level === "warn") console.error(output);
  else console.log(output);
}

export const logger: Logger = {
  debug: (context) => { if (process.env.NODE_ENV !== "production") write("debug", context); },
  info: (context) => write("info", context),
  warn: (context) => write("warn", context),
  error: (context) => write("error", context),
};
