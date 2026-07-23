"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { SupportedLocale } from "@/domain/types";
import type { Dictionary } from "@/i18n/dictionaries";

export function ForgotPasswordForm({ locale, copy }: { locale: SupportedLocale; copy: Dictionary["account"] }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      const response = await fetch("/api/auth/request-password-reset", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, redirectTo: `/${locale}/reset-password` }) });
      setMessage(response.status === 429 ? `${copy.tooManyRequests} ${copy.tryAgainLater}` : copy.passwordResetEmailSent);
    } catch { setMessage(copy.passwordResetEmailSent); }
    finally { setPending(false); }
  }
  return <form className="auth-form" onSubmit={submit} noValidate>
    <div><label htmlFor="recovery-email">{copy.email}</label><input id="recovery-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></div>
    {message && <p role="status" aria-live="polite">{message}</p>}
    <button className="button button-primary" disabled={pending}>{copy.resetPassword}</button>
    <Link href={`/${locale}/sign-in`}>{copy.signIn}</Link>
  </form>;
}

export function ResetPasswordForm({ locale, copy, token, initialError }: { locale: SupportedLocale; copy: Dictionary["account"]; token?: string; initialError?: string }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState(initialError ? (initialError === "TOKEN_EXPIRED" ? copy.verificationLinkExpired : copy.invalidVerificationLink) : "");
  const [success, setSuccess] = useState(false);
  const [pending, setPending] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (success) heading.current?.focus(); }, [success]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !token) return;
    if (password !== confirmation) { setMessage(copy.passwordMismatch); return; }
    if (password.length < 12 || password.length > 128 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) { setMessage(copy.passwordPolicy); return; }
    setPending(true); setMessage("");
    try {
      const response = await fetch("/api/auth/reset-password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ newPassword: password, token }) });
      if (response.ok) setSuccess(true);
      else setMessage(response.status === 429 ? `${copy.tooManyRequests} ${copy.tryAgainLater}` : copy.invalidVerificationLink);
    } catch { setMessage(copy.serviceTemporarilyUnavailable); }
    finally { setPending(false); }
  }
  if (success) return <section aria-live="polite"><h2 ref={heading} tabIndex={-1}>{copy.passwordChanged}</h2><p>{copy.signInAgain}</p><Link className="button button-primary" href={`/${locale}/sign-in`}>{copy.signIn}</Link></section>;
  if (!token) return <section><h2>{message || copy.invalidVerificationLink}</h2><Link href={`/${locale}/forgot-password`}>{copy.forgotPassword}</Link></section>;
  return <form className="auth-form" onSubmit={submit} noValidate>
    <p id="reset-password-help" className="form-help">{copy.passwordPolicy}</p>
    <div><label htmlFor="new-password">{copy.password}</label><input id="new-password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} aria-describedby="reset-password-help" value={password} onChange={(event) => setPassword(event.target.value)} /></div>
    <div><label htmlFor="confirm-new-password">{copy.confirmPassword}</label><input id="confirm-new-password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></div>
    {message && <p className="form-error" role="alert">{message}</p>}
    <button className="button button-primary" disabled={pending}>{copy.resetPassword}</button>
  </form>;
}
