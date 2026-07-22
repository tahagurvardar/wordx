import { after } from "next/server";
import { errorCategory } from "@/server/operations/errors";
import { logger } from "@/server/operations/logger";

export function scheduleEmail(operation: string, task: () => Promise<void>) {
  const run = async () => {
    try { await task(); }
    catch (error) { logger.error({ event: "email_delivery_failed", operation, errorCategory: errorCategory(error), retryable: true }); }
  };
  try { after(run); }
  catch { void run(); }
}
