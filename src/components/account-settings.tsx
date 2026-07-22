"use client";

import { useState, type FormEvent } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { SupportedLocale } from "@/domain/types";

export function AccountSettings({ locale, initial, copy }: { locale: SupportedLocale; initial: SupportedLocale | null; copy: Dictionary["account"] }) {
  const [status, setStatus] = useState<"idle" | "saved" | "failed">("idle");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/account/preferences", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ preferredLocale: form.get("preferredLocale") }) });
      setStatus(response.ok ? "saved" : "failed");
    } catch { setStatus("failed"); }
  }
  return <form className="settings-form" onSubmit={submit}>
    <label htmlFor="preferredLocale">{copy.preferredLocale}</label>
    <select id="preferredLocale" name="preferredLocale" defaultValue={initial ?? locale}><option value="en">{copy.englishLanguage}</option><option value="tr">{copy.turkishLanguage}</option></select>
    <button className="button button-secondary" type="submit">{copy.saveSettings}</button>
    <span role="status">{status === "saved" ? copy.progressSaved : status === "failed" ? copy.savingFailed : ""}</span>
  </form>;
}
