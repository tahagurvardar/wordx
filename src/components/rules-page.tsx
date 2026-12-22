import Link from "next/link";
import { GAME_CONFIG } from "@/config/game";
import type { SupportedLocale } from "@/domain/types";
import { formatCopy, getArenaCopy } from "@/i18n/arena";
import type { Dictionary } from "@/i18n/dictionaries";
import { MODE_ICON, type ArenaMode } from "./ui/game";
import { Icon, type IconName } from "./ui/icons";

export function RulesPage({ dictionary, locale }: { dictionary: Dictionary; locale: SupportedLocale }) {
  const copy = getArenaCopy(locale);
  const names = dictionary.landing.modes;
  const modes: [ArenaMode, string, string, string, string][] = [
    ["classic", dictionary.rules.classicTitle, copy.hub.classicPace, formatCopy(copy.hub.classicFacts, { rounds: GAME_CONFIG.classic.rounds, seconds: GAME_CONFIG.classic.roundSeconds }), dictionary.rules.classicBody],
    ["rush", dictionary.rules.quickRushTitle, copy.hub.rushPace, formatCopy(copy.hub.rushFacts, { seconds: GAME_CONFIG.quickRush.sessionSeconds }), dictionary.rules.quickRushBody],
    ["daily", dictionary.rules.dailyTitle, copy.hub.dailyPace, formatCopy(copy.hub.dailyFacts, { rounds: GAME_CONFIG.daily.rounds, seconds: GAME_CONFIG.daily.roundSeconds }), dictionary.rules.dailyBody],
  ];
  // Availability mirrors the domain rules: Freeze and Risk exist only in Classic.
  const mechanics: [IconName, string, string, string][] = [
    ["eye", dictionary.rules.revealTitle, dictionary.rules.revealBody, `${names.classic.name}, ${names.daily.name}`],
    ["snow", dictionary.rules.freezeTitle, dictionary.rules.freezeBody, names.classic.name],
    ["risk", dictionary.rules.riskTitle, dictionary.rules.riskBody, names.classic.name],
  ];

  return (
    <main className="inner-page shell rules-page">
      <header className="page-heading page-heading-wide">
        <p className="eyebrow"><Icon name="book" size={16} />{dictionary.rules.eyebrow}</p>
        <h1>{dictionary.rules.title}</h1>
        <p>{dictionary.rules.intro}</p>
        <div className="action-row">
          <Link className="button button-primary" href={`/${locale}/play`}><Icon name="play" size={16} />{copy.rules.start}</Link>
        </div>
      </header>
      <section aria-labelledby="rules-modes-title">
        <div className="section-heading"><p className="section-number">01 / 03</p><h2 id="rules-modes-title">{copy.rules.modesHeading}</h2></div>
        <div className="rule-mode-grid">
          {modes.map(([mode, title, pace, facts, body]) => (
            <article key={mode} data-mode={mode}>
              <span className="mode-glyph"><Icon name={MODE_ICON[mode]} size={20} /></span>
              <p className="mode-pace">{pace}</p>
              <h3>{title}</h3>
              <p className="mode-facts">{facts}</p>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="mechanics-section" aria-labelledby="mechanics-heading">
        <div className="section-heading"><p className="section-number">02 / 03</p><h2 id="mechanics-heading">{dictionary.rules.mechanicsTitle}</h2></div>
        <div className="mechanics-grid">
          {mechanics.map(([icon, title, body, availability]) => (
            <article key={title}>
              <span className="mechanic-icon"><Icon name={icon} size={20} /></span>
              <h3>{title}</h3>
              <p>{body}</p>
              <p className="mechanic-availability">{formatCopy(copy.rules.toolsAvailability, { modes: availability })}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="info-grid" aria-label={`03 / 03`}>
        <article><p className="section-number">03 / 03</p><h2>{dictionary.rules.scoringTitle}</h2><p>{dictionary.rules.scoringBody}</p></article>
        <article><p className="section-number">A11Y</p><h2>{dictionary.rules.accessTitle}</h2><p>{dictionary.rules.accessBody}</p></article>
      </section>
    </main>
  );
}
