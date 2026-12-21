import { Resend } from "resend";
import type { ServerEnvironment } from "@/server/env";
import { OperationalError } from "@/server/operations/errors";
import { logger } from "@/server/operations/logger";
import { metrics } from "@/server/operations/metrics";
import type { CapturedEmail, EmailRequest, TransactionalEmailService } from "./service";
import { renderEmail, type EmailPurpose } from "./templates";

abstract class RenderingEmailService implements TransactionalEmailService {
  constructor(protected readonly environment: ServerEnvironment) {}
  protected abstract deliver(purpose: EmailPurpose, request: EmailRequest): Promise<void>;
  sendEmailVerification(request: EmailRequest) { return this.deliver("verification", request); }
  sendPasswordReset(request: EmailRequest) { return this.deliver("password-reset", request); }
  sendPasswordChangedNotice(request: EmailRequest) { return this.deliver("password-changed", request); }
}

export class InMemoryTransactionalEmailService extends RenderingEmailService {
  readonly messages: CapturedEmail[] = [];
  protected async deliver(purpose: EmailPurpose, request: EmailRequest) {
    this.messages.push({ purpose, to: request.to, userId: request.userId, rendered: renderEmail(purpose, request.locale, request.actionUrl, this.environment.publicUrl), capturedAt: new Date() });
  }
}

export class DevelopmentCaptureEmailService extends InMemoryTransactionalEmailService {
  protected override async deliver(purpose: EmailPurpose, request: EmailRequest) {
    if (!["test","local"].includes(this.environment.classification)) throw new Error("Email capture is disabled.");
    await super.deliver(purpose, request);
    logger.info({ event: "email_captured", operation: purpose });
  }
}

export class ResendTransactionalEmailService extends RenderingEmailService {
  private readonly resend: Resend;
  constructor(environment: ServerEnvironment, resend?: Resend) {
    super(environment);
    this.resend = resend ?? new Resend(environment.resendApiKey);
  }
  protected async deliver(purpose: EmailPurpose, request: EmailRequest) {
    const rendered = renderEmail(purpose, request.locale, request.actionUrl, this.environment.publicUrl);
    try {
      const send = this.resend.emails.send({ from: this.environment.emailFrom!, replyTo: this.environment.emailReplyTo, to: request.to, subject: rendered.subject, html: rendered.html, text: rendered.text });
      const result = await Promise.race([send, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 8_000))]);
      if (result.error) throw new Error("provider-rejected");
    } catch {
      metrics().increment("email_provider_failure", { purpose });
      throw new OperationalError("EMAIL_PROVIDER_UNAVAILABLE", "Transactional email is temporarily unavailable.", true, { purpose });
    }
  }
}
