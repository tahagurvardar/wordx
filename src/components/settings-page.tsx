"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { SupportedLocale } from "@/domain/types";
import { getArenaCopy } from "@/i18n/arena";
import { readPreferences, savePreferences, type Preferences } from "@/lib/preferences";
import { Icon } from "./ui/icons";

export function SettingsPage({ locale }: { locale: SupportedLocale }) {
  const copy = getArenaCopy(locale);
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setPreferences(readPreferences()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const update = (next: Preferences) => {
    setPreferences(next);
    setSaved(savePreferences(next));
  };
  const themes = [["dark", copy.settings.themeDark], ["light", copy.settings.themeLight], ["system", copy.settings.themeSystem]] as const;
  const motions = [["system", copy.settings.motionSystem], ["reduced", copy.settings.motionReduced]] as const;

  return (
    <main className="inner-page shell settings-page">
      <header className="page-heading">
        <p className="eyebrow"><Icon name="gear" size={16} />{copy.nav.settings}</p>
        <h1>{copy.settings.title}</h1>
        <p>{copy.settings.intro}</p>
      </header>
      <div className="settings-grid">
        <fieldset className="choice-group" disabled={!preferences}>
          <legend>{copy.settings.theme}</legend>
          {themes.map(([value, label]) => (
            <label key={value} className="choice">
              <input type="radio" name="theme" value={value} checked={preferences?.theme === value}
                onChange={() => preferences && update({ ...preferences, theme: value })} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="choice-group" disabled={!preferences}>
          <legend>{copy.settings.motion}</legend>
          {motions.map(([value, label]) => (
            <label key={value} className="choice">
              <input type="radio" name="motion" value={value} checked={preferences?.motion === value}
                onChange={() => preferences && update({ ...preferences, motion: value })} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <section className="choice-group" aria-labelledby="settings-language">
          <h2 id="settings-language">{copy.settings.language}</h2>
          <div className="segmented">
            <Link href="/tr/settings" hrefLang="tr" lang="tr" aria-current={locale === "tr" ? "true" : undefined}>Türkçe</Link>
            <Link href="/en/settings" hrefLang="en" lang="en" aria-current={locale === "en" ? "true" : undefined}>English</Link>
          </div>
        </section>
        <section className="choice-group" aria-labelledby="settings-data">
          <h2 id="settings-data">{copy.settings.dataHeading}</h2>
          <Link className="text-link" href={`/${locale}/progress`}><Icon name="chart" size={16} />{copy.progress.reset}</Link>
        </section>
      </div>
      <p role="status" className="form-status">{saved ? copy.settings.saved : ""}</p>
    </main>
  );
}
