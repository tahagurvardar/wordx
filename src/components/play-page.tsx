import type { Dictionary } from "@/i18n/dictionaries";

export function PlayPage({ dictionary }: { dictionary: Dictionary }) {
  const modes = [
    {
      number: "01",
      title: dictionary.landing.modes.classic.name,
      badge: dictionary.play.availableNext,
      description: dictionary.play.classicDescription,
      details: dictionary.play.classicDetails,
      accent: true,
    },
    {
      number: "02",
      title: dictionary.landing.modes.quickRush.name,
      badge: dictionary.play.comingNext,
      description: dictionary.play.quickRushDescription,
      details: dictionary.play.quickRushDetails,
      accent: false,
    },
  ];

  return (
    <main className="inner-page shell">
      <header className="page-heading">
        <p className="eyebrow"><span aria-hidden="true" />{dictionary.play.eyebrow}</p>
        <h1>{dictionary.play.title}</h1>
        <p>{dictionary.play.intro}</p>
      </header>
      <div className="selection-grid">
        {modes.map((mode) => (
          <article className={`selection-card${mode.accent ? " selection-card-accent" : ""}`} key={mode.number}>
            <div className="selection-topline">
              <span className="selection-number">{mode.number}</span>
              <span className="status-badge">{mode.badge}</span>
            </div>
            <h2>{mode.title}</h2>
            <p>{mode.description}</p>
            <ul>
              {mode.details.map((detail) => <li key={detail}>{detail}</li>)}
            </ul>
          </article>
        ))}
      </div>
      <p className="phase-note" role="status">{dictionary.play.statusNote}</p>
    </main>
  );
}
