"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Icon, type IconName } from "./icons";

export type ArenaMode = "classic" | "rush" | "daily";
export const MODE_ICON: Record<ArenaMode, IconName> = { classic: "book", rush: "bolt", daily: "sun" };

export function GameHud({ mode, modeLabel, badge, progress, timer, score, children }: {
  mode: ArenaMode;
  modeLabel: string;
  badge?: string;
  progress?: { label: string; ariaLabel?: string; value: number; max: number; indeterminate?: boolean };
  timer?: ReactNode;
  score: { label: string; value: string };
  children?: ReactNode;
}) {
  return (
    <div className="game-hud" data-mode={mode}>
      <div className="hud-mode">
        <span className="hud-mode-icon"><Icon name={MODE_ICON[mode]} size={18} /></span>
        <span className="hud-mode-name">{modeLabel}</span>
        {badge && <span className="hud-badge">{badge}</span>}
      </div>
      {progress && (
        <div className="hud-progress">
          <span className="hud-label">{progress.label}</span>
          {!progress.indeterminate && (
            <div
              className="classic-progress"
              role="progressbar"
              aria-label={progress.ariaLabel ?? progress.label}
              aria-valuemin={1}
              aria-valuemax={progress.max}
              aria-valuenow={progress.value}
            >
              <span style={{ width: `${Math.min(100, (progress.value / progress.max) * 100)}%` }} />
            </div>
          )}
        </div>
      )}
      {timer}
      <div className="hud-score"><span className="hud-label">{score.label}</span><strong>{score.value}</strong></div>
      {children}
    </div>
  );
}

/** Visible countdown. Urgency is shown by icon and text, not color alone. */
export function Countdown({ seconds, label, unit, low, lowLabel, frozen, frozenLabel }: {
  seconds: string;
  label: string;
  unit: string;
  low: boolean;
  lowLabel: string;
  frozen?: boolean;
  frozenLabel?: string;
}) {
  const icon: IconName = frozen ? "snow" : low ? "warning" : "clock";
  return (
    <div className="timer-metric hud-timer" data-low={low || undefined} data-frozen={frozen || undefined}>
      <span className="hud-label">{label}</span>
      <span className="hud-timer-value">
        <Icon name={icon} size={18} />
        <strong>{seconds}</strong>
        <small>{unit}</small>
      </span>
      {(frozen || low) && <span className="hud-flag">{frozen ? frozenLabel : lowLabel}</span>}
    </div>
  );
}

export function LetterTiles({ letters, label }: { letters: { character: string | null; visible: boolean }[]; label: string }) {
  return (
    <div className="masked-word" role="img" aria-label={label} style={{ ["--n" as string]: letters.length }}>
      {letters.map((letter, index) => (
        <span className={letter.visible ? "is-visible" : ""} aria-hidden="true" key={index}>
          {letter.visible && letter.character ? letter.character : ""}
        </span>
      ))}
    </div>
  );
}

const TIP_PREFIX = "wordx:tip-dismissed:";

/** One short contextual hint shown until dismissed once on this device. */
export function FirstGameTip({ id, label, text, dismissLabel }: { id: string; label: string; text: string; dismissLabel: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let dismissed = true;
    try { dismissed = window.localStorage.getItem(TIP_PREFIX + id) === "1"; } catch { /* storage blocked */ }
    const timer = window.setTimeout(() => setVisible(!dismissed), 0);
    return () => window.clearTimeout(timer);
  }, [id]);
  if (!visible) return null;
  return (
    <aside className="first-tip" aria-label={label}>
      <p><strong>{label}.</strong> {text}</p>
      <button type="button" className="button button-ghost" onClick={() => {
        try { window.localStorage.setItem(TIP_PREFIX + id, "1"); } catch { /* storage blocked */ }
        setVisible(false);
      }}>{dismissLabel}</button>
    </aside>
  );
}

export function ResultHero({ mode, eyebrow, title, intro, scoreLabel, score, headingRef, status, comparison }: {
  mode: ArenaMode;
  eyebrow: string;
  title: string;
  intro: string;
  scoreLabel: string;
  score: string;
  headingRef?: RefObject<HTMLHeadingElement | null>;
  status?: ReactNode;
  comparison?: { text: string; best: boolean } | null;
}) {
  const fallbackRef = useRef<HTMLHeadingElement>(null);
  return (
    <header className="summary-heading result-hero" data-mode={mode}>
      <div className="result-copy">
        <p className="eyebrow"><Icon name={MODE_ICON[mode]} size={16} />{eyebrow}</p>
        <h1 ref={headingRef ?? fallbackRef} tabIndex={-1}>{title}</h1>
        <p>{intro}</p>
        {status}
      </div>
      <div className="summary-score">
        <span>{scoreLabel}</span>
        <strong>{score}</strong>
        {comparison && (
          <em className="result-best" data-best={comparison.best || undefined}>
            {comparison.best && <Icon name="trophy" size={16} />}{comparison.text}
          </em>
        )}
      </div>
    </header>
  );
}

export function StatGrid({ label, items }: { label: string; items: readonly (readonly [string, ReactNode])[] }) {
  return (
    <section className="summary-grid" aria-label={label}>
      {items.map(([name, value]) => <div key={name}><span>{name}</span><strong>{value}</strong></div>)}
    </section>
  );
}

export function RoundReview({ id, title, rows }: {
  id: string;
  title: string;
  rows: { key: string | number; label: string; answer: ReactNode; outcome: string; success: boolean; score: string }[];
}) {
  return (
    <section className="round-list" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <ol>
        {rows.map((row) => (
          <li key={row.key} data-success={row.success || undefined}>
            <span>{row.label}</span>
            <strong>{row.answer}</strong>
            <span className="round-outcome"><Icon name={row.success ? "check" : "cross"} size={16} />{row.outcome}</span>
            <b>{row.score}</b>
          </li>
        ))}
      </ol>
    </section>
  );
}
