"use client";

import { useRef, useState, type FormEvent } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { SupportedLocale } from "@/domain/types";

export function PrivacyControls({ locale, copy }: { locale: SupportedLocale; copy: Dictionary["account"] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  function close() { dialog.current?.close(); opener.current?.focus(); setError(""); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setError("");
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/account/delete", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: data.get("password") }) });
      if (response.ok) { window.location.replace(`/${locale}/account-deleted`); return; }
      setError(response.status === 400 ? copy.reauthenticationFailed : copy.deleteFailed);
    } catch { setError(copy.deleteFailed); }
    finally { setPending(false); }
  }
  return <>
    <section className="account-card" aria-labelledby="export-title"><h2 id="export-title">{copy.dataExport}</h2><p>{copy.exportExplanation}</p><p>{copy.exportExcludes}</p><a className="button button-secondary" href="/api/account/export" download>{copy.downloadData}</a></section>
    <section className="account-card danger-zone" aria-labelledby="delete-title"><h2 id="delete-title">{copy.permanentDeletion}</h2><p>{copy.deleteExplanation}</p><p>{copy.downloadRecommended}</p><button ref={opener} className="button button-danger" type="button" onClick={() => dialog.current?.showModal()}>{copy.openDeletion}</button></section>
    <dialog ref={dialog} className="confirmation-dialog" aria-labelledby="delete-dialog-title" aria-describedby="delete-dialog-description" onCancel={(event) => { event.preventDefault(); close(); }}>
      <form onSubmit={submit}><h2 id="delete-dialog-title">{copy.deleteDialogTitle}</h2><p id="delete-dialog-description">{copy.deleteConfirmation}</p>
        <label htmlFor="delete-password">{copy.confirmPassword}</label><input id="delete-password" name="password" type="password" required minLength={12} maxLength={128} autoComplete="current-password" aria-describedby={error ? "delete-error" : undefined} />
        <label className="checkbox-row"><input name="confirmation" type="checkbox" required />{copy.confirmDeletionCheck}</label>
        <p id="delete-error" role="alert">{error}</p><div className="dialog-actions"><button className="button button-danger" type="submit" disabled={pending}>{copy.deleteFinal}</button><button className="button button-secondary" type="button" onClick={close} disabled={pending}>{copy.cancel}</button></div>
      </form>
    </dialog>
  </>;
}
