import { correlationIdFromHeaders } from "@/server/operations/correlation";
import { logger } from "@/server/operations/logger";
import { metrics } from "@/server/operations/metrics";
import { recordVerifiedResendEvent, verifyResendWebhook } from "@/server/webhooks/resend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const correlationId = correlationIdFromHeaders(request.headers);
  const id = request.headers.get("svix-id");
  const timestamp = request.headers.get("svix-timestamp");
  const signature = request.headers.get("svix-signature");
  if (!id || !timestamp || !signature || id.length > 200) {
    metrics().increment("webhook_verification_failure", { reason: "missing_headers" });
    return Response.json({ status: "invalid", correlationId }, { status: 400, headers: { "cache-control": "no-store" } });
  }
  const rawBody = await request.text();
  try {
    const verified = verifyResendWebhook(rawBody, { id, timestamp, signature });
    const result = await recordVerifiedResendEvent(id, verified);
    return Response.json(result, { status: 200, headers: { "cache-control": "no-store" } });
  } catch {
    metrics().increment("webhook_verification_failure", { reason: "invalid_signature_or_payload" });
    logger.warn({ event: "resend_webhook_rejected", correlationId, route: "/api/webhooks/resend" });
    return Response.json({ status: "invalid", correlationId }, { status: 400, headers: { "cache-control": "no-store" } });
  }
}
