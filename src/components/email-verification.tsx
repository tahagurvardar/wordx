"use client";

import { useState } from "react";
import type { SupportedLocale } from "@/domain/types";
import type { Dictionary } from "@/i18n/dictionaries";

export function ResendVerification({ locale, email, copy }: { locale: SupportedLocale; email: string; copy: Dictionary["account"] }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function resend() {
    if (pending) return;
    setPending(true);
    try {
      const response = await fetch("/api/auth/send-verification-email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, callbackURL: `/${locale}/account/verify-email?status=verified` }) });
      setMessage(response.status === 429 ? `${copy.tooManyRequests} ${copy.tryAgainLater}` : copy.verificationEmailSent);
    } catch { setMessage(copy.verificationEmailSent); }
    finally { setPending(false); }
  }
  return <div className="verification-status"><button className="button button-secondary" type="button" onClick={resend} disabled={pending}>{copy.resendVerificationEmail}</button>{message && <p role="status" aria-live="polite">{message}</p>}</div>;
}
