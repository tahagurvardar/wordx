import Link from "next/link";

export default function NotFound() {
  return (
    <main className="language-page">
      <section className="language-panel">
        <p className="eyebrow"><span aria-hidden="true" />404</p>
        <h1>Word not found.</h1>
        <p>Kelime bulunamadı.</p>
        <Link className="button button-primary" href="/">Choose language</Link>
      </section>
    </main>
  );
}
