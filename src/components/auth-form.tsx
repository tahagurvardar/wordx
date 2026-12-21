"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { SupportedLocale } from "@/domain/types";
import { safeReturnPath, signInInputSchema, signUpInputSchema } from "@/domain/account";

// The server markup must not accept credentials before React owns submission.
const subscribeHydration = () => () => undefined;

export function AuthForm({ locale, mode, copy, returnTo }: { locale: SupportedLocale; mode: "sign-in" | "sign-up"; copy: Dictionary["account"]; returnTo?: string }) {
  const ready = useSyncExternalStore(subscribeHydration, () => true, () => false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmationRef = useRef<HTMLInputElement>(null);
  const destination = safeReturnPath(returnTo, locale);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const currentEmail = emailRef.current?.value ?? email;
    const currentPassword = passwordRef.current?.value ?? password;
    const currentConfirmation = confirmationRef.current?.value ?? confirmation;
    const parsed = mode === "sign-in"
      ? signInInputSchema.safeParse({ email: currentEmail, password: currentPassword, returnTo })
      : signUpInputSchema.safeParse({ email: currentEmail, password: currentPassword, confirmPassword: currentConfirmation, returnTo });
    if (!parsed.success) {
      setError(parsed.error.issues.some((issue) => issue.message === "password-mismatch") ? copy.passwordMismatch : copy.validationError);
      return;
    }
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/${mode === "sign-in" ? "sign-in" : "sign-up"}/email`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: parsed.data.email, password: parsed.data.password, ...(mode === "sign-up" ? { name: parsed.data.email.split("@")[0], preferredLocale: locale === "tr" ? "TR" : "EN" } : {}) }),
      });
      await response.json().catch(() => null);
      if (!response.ok) {
        setError(mode === "sign-in" ? copy.invalidCredentials : copy.unavailable);
      } else {
        let sessionResponse = await fetch("/api/auth/get-session", { credentials: "include", cache: "no-store" });
        let session = await sessionResponse.json().catch(() => null) as unknown;
        if (!session && mode === "sign-up") {
          const signInResponse = await fetch("/api/auth/sign-in/email", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: parsed.data.email, password: parsed.data.password }) });
          await signInResponse.json().catch(() => null);
          sessionResponse = await fetch("/api/auth/get-session", { credentials: "include", cache: "no-store" });
          session = await sessionResponse.json().catch(() => null);
        }
        if (!session) setError(copy.unavailable);
        else window.location.assign(destination);
      }
    } catch { setError(copy.unavailable); }
    finally { setPending(false); }
  }
  return (
    <form className="auth-form" onSubmit={submit} noValidate>
      <div><label htmlFor="email">{copy.email}</label><input disabled={!ready} ref={emailRef} id="email" name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></div>
      <div><label htmlFor="password">{copy.password}</label><input disabled={!ready} ref={passwordRef} id="password" name="password" type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} required minLength={mode === "sign-up" ? 12 : 1} maxLength={128} aria-describedby={mode === "sign-up" ? "password-help" : undefined} value={password} onChange={(event) => setPassword(event.target.value)} /></div>
      {mode === "sign-up" && <>
        <p id="password-help" className="form-help">{copy.passwordPolicy}</p>
        <div><label htmlFor="confirmPassword">{copy.confirmPassword}</label><input disabled={!ready} ref={confirmationRef} id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></div>
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-primary" type="submit" disabled={!ready || pending}>{mode === "sign-in" ? copy.signIn : copy.createAccount}</button>
      <Link href={mode === "sign-in" ? `/${locale}/sign-up` : `/${locale}/sign-in`}>
        {mode === "sign-in" ? copy.createAccount : copy.signIn}
      </Link>
      {mode === "sign-in" && <Link href={`/${locale}/forgot-password`}>{copy.forgotPassword}</Link>}
    </form>
  );
}
