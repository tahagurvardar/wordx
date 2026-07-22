import Link from "next/link";
import { BRAND } from "@/config/brand";

export default function LanguageSelectionPage() {
  return (
    <main className="language-page">
      <section className="language-panel" aria-labelledby="language-heading">
        <span className="language-mark" aria-hidden="true">W</span>
        <p className="eyebrow"><span aria-hidden="true" />TR · EN</p>
        <h1 id="language-heading">{BRAND.productName}</h1>
        <p>Choose your language · Dilini seç</p>
        <div className="language-actions">
          <Link className="button button-primary" href="/tr" hrefLang="tr">Türkçe</Link>
          <Link className="button button-secondary" href="/en" hrefLang="en">English</Link>
        </div>
      </section>
    </main>
  );
}
