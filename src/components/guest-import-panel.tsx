"use client";

import { useEffect, useRef, useState } from "react";
import { BrowserDailyProgressRepository } from "@/adapters/browser-daily-progress-repository";
import type { Dictionary } from "@/i18n/dictionaries";

type Summary = { imported: number; alreadyExisted: number; rejected: number };

export function GuestImportPanel({ copy }: { copy: Dictionary["account"] }) {
  const [confirming, setConfirming] = useState(false);
  const [available, setAvailable] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const repository = new BrowserDailyProgressRepository();
    void Promise.all([repository.read("tr"), repository.read("en")]).then(([tr, en]) => setAvailable(tr.completions.length + en.completions.length));
  }, []);
  useEffect(() => { if (confirming) confirmRef.current?.focus(); }, [confirming]);
  async function importProgress() {
    setPending(true);
    try {
      const repository = new BrowserDailyProgressRepository();
      const [tr, en] = await Promise.all([repository.read("tr"), repository.read("en")]);
      const records = [...tr.completions, ...en.completions].map((record) => ({ mode: "official", record }));
      const response = await fetch("/api/progress/import", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ records }) });
      if (!response.ok) throw new Error("import-failed");
      setSummary(await response.json() as Summary);
      setConfirming(false);
    } catch { setSummary({ imported: 0, alreadyExisted: 0, rejected: 0 }); }
    finally { setPending(false); }
  }
  if (available === null || available === 0) return null;
  return <section className="account-card import-panel">
    <h2>{copy.importTitle}</h2><p>{copy.importBody}</p>
    {!confirming && !summary && <button className="button button-secondary" type="button" onClick={() => setConfirming(true)}>{copy.importAction}</button>}
    {confirming && <div className="button-row" role="dialog" aria-label={copy.importTitle}><button ref={confirmRef} className="button button-primary" type="button" disabled={pending} onClick={() => void importProgress()}>{copy.importAction}</button><button className="button button-secondary" type="button" disabled={pending} onClick={() => setConfirming(false)}>{copy.importCancel}</button></div>}
    {summary && <p role="status"><strong>{copy.importCompleted}.</strong> {copy.imported}: {summary.imported} · {copy.alreadyExists}: {summary.alreadyExisted} · {copy.rejected}: {summary.rejected}</p>}
  </section>;
}
