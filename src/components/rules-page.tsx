import type { Dictionary } from "@/i18n/dictionaries";

export function RulesPage({ dictionary }: { dictionary: Dictionary }) {
  const mechanics = [
    ["R", dictionary.rules.revealTitle, dictionary.rules.revealBody],
    ["F", dictionary.rules.freezeTitle, dictionary.rules.freezeBody],
    ["×", dictionary.rules.riskTitle, dictionary.rules.riskBody],
  ];

  return (
    <main className="inner-page shell">
      <header className="page-heading page-heading-wide">
        <p className="eyebrow"><span aria-hidden="true" />{dictionary.rules.eyebrow}</p>
        <h1>{dictionary.rules.title}</h1>
        <p>{dictionary.rules.intro}</p>
      </header>
      <section className="rule-mode-grid" aria-label={dictionary.rules.eyebrow}>
        <article><span>01</span><h2>{dictionary.rules.classicTitle}</h2><p>{dictionary.rules.classicBody}</p></article>
        <article><span>02</span><h2>{dictionary.rules.quickRushTitle}</h2><p>{dictionary.rules.quickRushBody}</p></article>
        <article><span>03</span><h2>{dictionary.rules.dailyTitle}</h2><p>{dictionary.rules.dailyBody}</p></article>
      </section>
      <section className="mechanics-section" aria-labelledby="mechanics-heading">
        <div className="section-heading"><p className="section-number">04 / 05</p><h2 id="mechanics-heading">{dictionary.rules.mechanicsTitle}</h2></div>
        <div className="mechanics-grid">
          {mechanics.map(([symbol, title, body]) => (
            <article key={title}><span aria-hidden="true">{symbol}</span><h3>{title}</h3><p>{body}</p></article>
          ))}
        </div>
      </section>
      <section className="info-grid">
        <article><p className="section-number">05</p><h2>{dictionary.rules.scoringTitle}</h2><p>{dictionary.rules.scoringBody}</p></article>
        <article><p className="section-number">A11Y</p><h2>{dictionary.rules.accessTitle}</h2><p>{dictionary.rules.accessBody}</p></article>
      </section>
    </main>
  );
}
