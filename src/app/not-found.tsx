import Link from "next/link";
import { WordmarkX } from "@/components/ui/wordmark";
import { arenaCopy } from "@/i18n/arena";

export default function NotFound() {
  const { en, tr } = arenaCopy;
  return (
    <main className="language-page">
      <section className="language-panel status-panel-page" aria-labelledby="not-found-title">
        <WordmarkX size={48} />
        <p className="eyebrow">404</p>
        <h1 id="not-found-title">{en.errors.notFoundTitle}</h1>
        <p>{en.errors.notFoundBody}</p>
        <p lang="tr">{tr.errors.notFoundTitle} {tr.errors.notFoundBody}</p>
        <div className="language-actions">
          <Link className="button button-primary" href="/en">{en.errors.home}</Link>
          <Link className="button button-secondary" href="/tr" lang="tr">{tr.errors.home}</Link>
        </div>
      </section>
    </main>
  );
}
