import type { SupportedLocale } from "@/domain/types";
import type { EmailPurpose, RenderedEmail } from "./templates";

export interface EmailRequest { to: string; locale: SupportedLocale; actionUrl: string; userId?: string; }
export interface TransactionalEmailService {
  sendEmailVerification(request: EmailRequest): Promise<void>;
  sendPasswordReset(request: EmailRequest): Promise<void>;
  sendPasswordChangedNotice(request: EmailRequest): Promise<void>;
}

export interface CapturedEmail {
  purpose: EmailPurpose;
  to: string;
  userId?: string;
  rendered: RenderedEmail;
  capturedAt: Date;
}
