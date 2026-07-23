export type MetricName =
  | "auth_result"
  | "verification_email_requested"
  | "password_reset_email_requested"
  | "email_provider_failure"
  | "database_operation_failure"
  | "game_completion_persisted"
  | "progression_reconciliation"
  | "account_deletion"
  | "webhook_verification_failure"
  | "readiness_failure"
  | "route_duration_ms";

export interface MetricsAdapter {
  increment(name: MetricName, labels?: Readonly<Record<string, string>>): void;
  timing(name: MetricName, milliseconds: number, labels?: Readonly<Record<string, string>>): void;
}

export const noOpMetrics: MetricsAdapter = { increment() {}, timing() {} };
let adapter: MetricsAdapter = noOpMetrics;

export function metrics(): MetricsAdapter { return adapter; }
export function setMetricsAdapter(next: MetricsAdapter) { adapter = next; }
