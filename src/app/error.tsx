"use client";

import Link from "next/link";
import { WordmarkX } from "@/components/ui/wordmark";
import { arenaCopy } from "@/i18n/arena";

// Route-level error boundary. Shows no error detail; guest data stays in the browser.
export default function RouteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { en, tr } = arenaCopy;
  return (
    <main className="language-page">
      <section className="language-panel status-panel-page" role="alert" aria-labelledby="route-error-title">
        <WordmarkX size={48} />
        <h1 id="route-error-title">{en.errors.errorTitle}</h1>
        <p>{en.errors.errorBody}</p>
        <p lang="tr">{tr.errors.errorTitle} {tr.errors.errorBody}</p>
        <div className="language-actions">
          <button className="button button-primary" type="button" onClick={reset}>{en.errors.retry} · {tr.errors.retry}</button>
          <Link className="button button-secondary" href="/en">{en.errors.home}</Link>
          <Link className="button button-secondary" href="/tr" lang="tr">{tr.errors.home}</Link>
        </div>
      </section>
    </main>
  );
}
