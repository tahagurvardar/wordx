"use client";

import { useState } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { SupportedLocale } from "@/domain/types";

export interface SafeSession { id: string; current: boolean; createdAt: string; updatedAt: string; expiresAt: string; deviceSummary: string | null }

export function SecuritySessions({ locale, initial, copy }: { locale: SupportedLocale; initial: SafeSession[]; copy: Dictionary["account"] }) {
  const [sessions, setSessions] = useState(initial);
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const formatter = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  async function action(body: { action: "revoke"; sessionId: string } | { action: "revokeOthers" }) {
    if (pending) return;
    setPending(true); setStatus("");
    try {
      const response = await fetch("/api/account/sessions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error("failed");
      if (body.action === "revoke") { setSessions((value) => value.filter((item) => item.id !== body.sessionId)); setStatus(copy.sessionRevoked); }
      else { setSessions((value) => value.filter((item) => item.current)); setStatus(copy.sessionsRevoked); }
    } catch { setStatus(copy.sessionActionFailed); }
    finally { setPending(false); }
  }
  async function signOut() {
    if (pending) return;
    setPending(true);
    try {
      const response = await fetch("/api/auth/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      if (!response.ok) throw new Error("Sign-out failed");
      window.location.replace(`/${locale}`);
    } catch {
      setStatus(copy.sessionActionFailed);
      setPending(false);
    }
  }
  const others = sessions.filter((item) => !item.current);
  return <><p role="status" aria-live="polite">{status}</p><ul className="session-list">{sessions.map((item) => <li key={item.id}>
    <div><strong>{item.current ? copy.currentSession : item.deviceSummary ?? copy.unknownDevice}</strong><span>{copy.device}: {item.deviceSummary ?? copy.unknownDevice}</span></div>
    <dl><div><dt>{copy.created}</dt><dd><time dateTime={item.createdAt}>{formatter.format(new Date(item.createdAt))}</time></dd></div><div><dt>{copy.updated}</dt><dd><time dateTime={item.updatedAt}>{formatter.format(new Date(item.updatedAt))}</time></dd></div><div><dt>{copy.expires}</dt><dd><time dateTime={item.expiresAt}>{formatter.format(new Date(item.expiresAt))}</time></dd></div></dl>
    {item.current ? <button className="button button-secondary" type="button" disabled={pending} onClick={signOut}>{copy.signOut}</button> : <button className="button button-secondary" type="button" disabled={pending} onClick={() => action({ action: "revoke", sessionId: item.id })}>{copy.revokeSession}</button>}
  </li>)}</ul>{others.length ? <button className="button button-danger" type="button" disabled={pending} onClick={() => { if (window.confirm(copy.confirmRevokeOthers)) void action({ action: "revokeOthers" }); }}>{copy.revokeOthers}</button> : <p className="empty-state">{copy.noOtherSessions}</p>}</>;
}
