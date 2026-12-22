"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { SupportedLocale } from "@/domain/types";
import { getArenaCopy } from "@/i18n/arena";
import type { Dictionary } from "@/i18n/dictionaries";
import { clearPracticeData } from "@/lib/practice-history";
import { Icon } from "./ui/icons";
import { MODE_ICON } from "./ui/game";
import { PracticePanel, usePracticeHistory } from "./ui/practice";

export function ProgressPage({ locale, dictionary, accountsEnabled }: { locale: SupportedLocale; dictionary: Dictionary; accountsEnabled: boolean }) {
  const copy = getArenaCopy(locale);
  const history = usePracticeHistory();
  const [confirming, setConfirming] = useState(false);
  const [cleared, setCleared] = useState(false);
  const localeTag = locale === "tr" ? "tr-TR" : "en-US";
  const number = useMemo(() => new Intl.NumberFormat(localeTag), [localeTag]);
  const date = useMemo(() => new Intl.DateTimeFormat(localeTag, { dateStyle: "medium", timeStyle: "short" }), [localeTag]);
  const modeName = { classic: dictionary.landing.modes.classic.name, rush: dictionary.landing.modes.quickRush.name, daily: dictionary.landing.modes.daily.name };
  const rows = (history ?? []).filter((record) => record.locale === locale);

  return (
    <main className="inner-page shell progress-page">
      <header className="page-heading">
        <p className="eyebrow"><Icon name="chart" size={16} />{copy.nav.progress}</p>
        <h1>{copy.progress.title}</h1>
        <p>{copy.progress.intro}</p>
      </header>
      <PracticePanel locale={locale} copy={copy} />
      <section className="history-section" aria-labelledby="practice-history-title">
        <div className="history-head">
          <h2 id="practice-history-title">{copy.progress.historyHeading}</h2>
          <span className="status-badge">{copy.progress.localLabel}</span>
        </div>
        {history !== null && rows.length === 0 ? <p className="empty-state">{copy.practice.empty}</p> : (
          <ol className="practice-history">
            {rows.map((record) => (
              <li key={record.id} data-mode={record.mode}>
                <span className="history-mode"><Icon name={MODE_ICON[record.mode]} size={16} />{modeName[record.mode]}</span>
                <span><span className="sr-only">{copy.progress.score}: </span><strong>{number.format(record.score)}</strong></span>
                <span>{copy.progress.correct}: {number.format(record.correct)} / {number.format(record.total)}</span>
                <time dateTime={record.completedAt}>{date.format(new Date(record.completedAt))}</time>
              </li>
            ))}
          </ol>
        )}
      </section>
      {accountsEnabled && (
        <p className="account-progress-link"><Link className="text-link" href={`/${locale}/account/progress`}><Icon name="user" size={16} />{copy.progress.accountLink}</Link></p>
      )}
      <section className="data-zone" aria-labelledby="local-data-title">
        <h2 id="local-data-title">{copy.settings.dataHeading}</h2>
        {confirming ? (
          <div className="inline-confirm" role="group" aria-label={copy.progress.reset}>
            <p>{copy.progress.resetConfirm}</p>
            <div className="action-row">
              <button className="button button-danger" type="button" onClick={() => { clearPracticeData(); setConfirming(false); setCleared(true); }}>{copy.progress.resetYes}</button>
              <button className="button button-secondary" type="button" autoFocus onClick={() => setConfirming(false)}>{copy.progress.resetCancel}</button>
            </div>
          </div>
        ) : (
          <button className="button button-secondary" type="button" onClick={() => { setCleared(false); setConfirming(true); }}>{copy.progress.reset}</button>
        )}
        <p role="status" className="form-status">{cleared ? copy.progress.resetDone : ""}</p>
      </section>
    </main>
  );
}
