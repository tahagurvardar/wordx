import Link from "next/link";
import { GAME_CONFIG } from "@/config/game";
import type { SupportedLocale } from "@/domain/types";
import { formatCopy, getArenaCopy } from "@/i18n/arena";
import type { Dictionary } from "@/i18n/dictionaries";
import { Icon } from "./ui/icons";
import { DailyStatus, ModeCard } from "./ui/mode-card";
import { PracticePanel } from "./ui/practice";

interface LandingPageProps {
  locale: SupportedLocale;
  dictionary: Dictionary;
}

export function LandingPage({ locale, dictionary }: LandingPageProps) {
  const copy = getArenaCopy(locale);
  const modes = dictionary.landing.modes;
  return (
    <main className="hub">
      <section className="hero shell" aria-labelledby="hub-title">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-rule" aria-hidden="true" />{copy.hub.eyebrow}</p>
          <h1 id="hub-title">{dictionary.landing.title}</h1>
          <p className="tagline">{dictionary.landing.tagline}</p>
          <p className="hero-intro">{copy.hub.intro}</p>
          <div className="action-row">
            <Link className="button button-primary button-large" href={`/${locale}/play?start=classic`}>
              <Icon name="play" size={18} />{copy.hub.primaryCta}
            </Link>
            <Link className="button button-ghost" href={`/${locale}/how-to-play`}>
              {copy.hub.secondaryCta}<Icon name="arrow" size={18} />
            </Link>
          </div>
        </div>
        <div className="arena-board" aria-hidden="true">
          <div className="arena-tiles">
            {["W", "O", "R", "D", "X"].map((letter, index) => (
              <span className={`arena-tile${index === 4 ? " arena-tile-x" : ""}`} key={letter} style={{ ["--i" as string]: index }}>{letter}</span>
            ))}
          </div>
          <p className="arena-caption"><span>TR</span><i />{copy.hub.boardCaption}<i /><span>EN</span></p>
        </div>
      </section>

      <section className="modes-section shell" aria-labelledby="mode-heading">
        <div className="section-heading">
          <p className="section-number">01 / 02</p>
          <h2 id="mode-heading">{copy.hub.modesHeading}</h2>
        </div>
        <div className="mode-grid">
          <ModeCard
            mode="classic" index={1} name={modes.classic.name} pace={copy.hub.classicPace}
            facts={formatCopy(copy.hub.classicFacts, { rounds: GAME_CONFIG.classic.rounds, seconds: GAME_CONFIG.classic.roundSeconds })}
            summary={modes.classic.summary}
            status={<ul className="mode-details">{dictionary.play.classicDetails.map((detail) => <li key={detail}>{detail}</li>)}</ul>}
            action={<Link className="button button-mode" href={`/${locale}/play?start=classic`}><Icon name="play" size={16} />{copy.hub.playClassic}</Link>}
          />
          <ModeCard
            mode="rush" index={2} name={modes.quickRush.name} pace={copy.hub.rushPace}
            facts={formatCopy(copy.hub.rushFacts, { seconds: GAME_CONFIG.quickRush.sessionSeconds })}
            summary={modes.quickRush.summary}
            status={<ul className="mode-details">{dictionary.play.quickRushDetails.map((detail) => <li key={detail}>{detail}</li>)}</ul>}
            action={<Link className="button button-mode" href={`/${locale}/play?start=rush`}><Icon name="bolt" size={16} />{copy.hub.playRush}</Link>}
          />
          <ModeCard
            mode="daily" index={3} name={modes.daily.name} pace={copy.hub.dailyPace}
            facts={formatCopy(copy.hub.dailyFacts, { rounds: GAME_CONFIG.daily.rounds, seconds: GAME_CONFIG.daily.roundSeconds })}
            summary={modes.daily.summary}
            status={<DailyStatus locale={locale} copy={copy} />}
            action={<Link className="button button-mode" href={`/${locale}/daily`}><Icon name="sun" size={16} />{copy.hub.playDaily}</Link>}
          />
        </div>
      </section>

      <section className="shell hub-practice" aria-label={copy.practice.heading}>
        <p className="section-number">02 / 02</p>
        <PracticePanel locale={locale} copy={copy} compact />
      </section>
    </main>
  );
}
