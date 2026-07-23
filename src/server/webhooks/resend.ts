import { Resend } from "resend";
import { z } from "zod";
import { getPrisma } from "@/server/database";
import { getServerEnvironment } from "@/server/env";

const supportedEvent = z.enum(["email.sent", "email.delivered", "email.bounced", "email.complained", "email.delivery_delayed"]);
const verifiedEventSchema = z.object({
  type: z.string(),
  created_at: z.string().datetime(),
  data: z.object({ email_id: z.string().min(1).max(200) }).passthrough(),
}).passthrough();

export interface ResendSignatureHeaders { id: string; timestamp: string; signature: string; }

export function verifyResendWebhook(rawBody: string, headers: ResendSignatureHeaders): unknown {
  const environment = getServerEnvironment();
  const resend = new Resend(environment.resendApiKey ?? "re_webhook_verification_only");
  return resend.webhooks.verify({ payload: rawBody, headers, webhookSecret: environment.resendWebhookSecret! });
}

export async function recordVerifiedResendEvent(providerEventId: string, input: unknown) {
  const parsed = verifiedEventSchema.parse(input);
  const eventType = supportedEvent.safeParse(parsed.type);
  if (!eventType.success) return { status: "ignored" as const, recorded: false };
  const failureCategory = eventType.data === "email.bounced" ? "BOUNCE" : eventType.data === "email.complained" ? "COMPLAINT" : eventType.data === "email.delivery_delayed" ? "DELAY" : null;
  const result = await getPrisma().emailDeliveryEvent.createMany({ data: [{
    providerEventId,
    providerMessageId: parsed.data.email_id,
    eventType: eventType.data,
    occurredAt: new Date(parsed.created_at),
    sanitizedFailureCategory: failureCategory,
  }], skipDuplicates: true });
  return { status: "accepted" as const, recorded: result.count === 1 };
}
