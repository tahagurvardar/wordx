import Link from "next/link";
import { BRAND } from "@/config/brand";
import type { SupportedLocale } from "@/domain/types";
import type { Dictionary } from "@/i18n/dictionaries";

interface LandingPageProps {
  locale: SupportedLocale;
  dictionary: Dictionary;
}

export function LandingPage({ locale, dictionary }: LandingPageProps) {
  return (
    <main>
      <section className="hero shell">
        <div className="hero-copy">
          <p className="eyebrow"><span aria-hidden="true" />{dictionary.landing.eyebrow}</p>
          <h1>{dictionary.landing.title}</h1>
          <p className="tagline">{dictionary.landing.tagline}</p>
          <p className="hero-intro">{dictionary.landing.intro}</p>
          <div className="action-row">
            <Link className="button button-primary" href={`/${locale}/play`}>
              {dictionary.landing.playAction}<span aria-hidden="true">→</span>
            </Link>
            <Link className="button button-secondary" href={`/${locale}/how-to-play`}>
              {dictionary.landing.learnAction}
            </Link>
          </div>
        </div>
        <div className="letter-board" aria-hidden="true">
          <div className="board-glow" />
          {Array.from(BRAND.productName.toUpperCase()).map((letter, index) => (
            <span className={index === 4 ? "accent-tile" : ""} key={`${letter}-${index}`}>{letter}</span>
          ))}
          <p>TR <i /> EN</p>
        </div>
      </section>

      <section className="modes-section shell" aria-labelledby="mode-heading">
        <div className="section-heading">
          <p className="section-number">01 / 03</p>
          <h2 id="mode-heading">{dictionary.landing.modeHeading}</h2>
        </div>
        <div className="mode-grid">
          <article className="mode-card">
            <div className="mode-icon" aria-hidden="true">10</div>
            <p className="mode-meta">{dictionary.landing.modes.classic.meta}</p>
            <h3>{dictionary.landing.modes.classic.name}</h3>
            <p>{dictionary.landing.modes.classic.summary}</p>
          </article>
          <article className="mode-card mode-card-accent">
            <div className="mode-icon" aria-hidden="true">60</div>
            <p className="mode-meta">{dictionary.landing.modes.quickRush.meta}</p>
            <h3>{dictionary.landing.modes.quickRush.name}</h3>
            <p>{dictionary.landing.modes.quickRush.summary}</p>
          </article>
          <article className="mode-card">
            <div className="mode-icon" aria-hidden="true">24</div>
            <p className="mode-meta">{dictionary.landing.modes.daily.meta}</p>
            <h3>{dictionary.landing.modes.daily.name}</h3>
            <p>{dictionary.landing.modes.daily.summary}</p>
          </article>
        </div>
      </section>
      <div className="sr-only" aria-live="polite" aria-atomic="true" />
    </main>
  );
}
