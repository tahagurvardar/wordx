import { boundedText, RequestError } from "@/server/request";
import { correlationIdFromHeaders } from "@/server/operations/correlation";
import { logger } from "@/server/operations/logger";
import { metrics } from "@/server/operations/metrics";
import { recordVerifiedResendEvent, verifyResendWebhook } from "@/server/webhooks/resend";
import { publicAccountsEnabled } from "@/server/public-accounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_WEBHOOK_BYTES = 262_144;

export async function POST(request: Request) {
  if (!publicAccountsEnabled()) return new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
  const correlationId = correlationIdFromHeaders(request.headers);
  const id = request.headers.get("svix-id");
  const timestamp = request.headers.get("svix-timestamp");
  const signature = request.headers.get("svix-signature");
  if (!id || !timestamp || !signature || id.length > 200) {
    metrics().increment("webhook_verification_failure", { reason: "missing_headers" });
    return Response.json({ status: "invalid", correlationId }, { status: 400, headers: { "cache-control": "no-store" } });
  }
  try {
    const rawBody = await boundedText(request, MAX_WEBHOOK_BYTES);
    const verified = verifyResendWebhook(rawBody, { id, timestamp, signature });
    const result = await recordVerifiedResendEvent(id, verified);
    return Response.json(result, { status: 200, headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (error instanceof RequestError) return Response.json({ status: "invalid", correlationId }, { status: error.status, headers: { "cache-control": "no-store" } });
    metrics().increment("webhook_verification_failure", { reason: "invalid_signature_or_payload" });
    logger.warn({ event: "resend_webhook_rejected", correlationId, route: "/api/webhooks/resend" });
    return Response.json({ status: "invalid", correlationId }, { status: 400, headers: { "cache-control": "no-store" } });
  }
}
