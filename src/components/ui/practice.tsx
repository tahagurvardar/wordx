"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BrowserDailyProgressRepository } from "@/adapters/browser-daily-progress-repository";
import type { SupportedLocale } from "@/domain/types";
import { formatCopy, type ArenaCopy } from "@/i18n/arena";
import {
  bestPracticeScore,
  parsePracticeHistory,
  PRACTICE_HISTORY_KEY,
  recordPractice,
  subscribePracticeHistory,
  type PracticeRecord,
} from "@/lib/practice-history";

function rawHistory() {
  try { return window.localStorage.getItem(PRACTICE_HISTORY_KEY); } catch { return null; }
}

export function usePracticeHistory(): PracticeRecord[] | null {
  // The raw string is a stable snapshot; null on the server means "not yet known".
  const raw = useSyncExternalStore(subscribePracticeHistory, () => rawHistory() ?? "", () => null);
  return useMemo(() => raw === null ? null : parsePracticeHistory(raw), [raw]);
}

export function useLocalDailyStreak(locale: SupportedLocale) {
  const [streak, setStreak] = useState<number | null>(null);
  const history = usePracticeHistory();
  useEffect(() => {
    let live = true;
    void new BrowserDailyProgressRepository().read(locale).then((summary) => { if (live) setStreak(summary.currentStreak); });
    return () => { live = false; };
  }, [locale, history]);
  return streak;
}

/** Records a finished guest game once and reports how it compares with the local best. */
export function usePracticeResult(record: PracticeRecord | null, copy: ArenaCopy, format: (value: number) => string) {
  const [comparison, setComparison] = useState<{ text: string; best: boolean } | null>(null);
  const recorded = useRef<string | null>(null);
  useEffect(() => {
    if (!record || recorded.current === record.id) return;
    recorded.current = record.id;
    const { previousBest } = recordPractice(record);
    const text = previousBest === null
      ? copy.results.firstResult
      : record.score > previousBest
        ? copy.results.newBest
        : formatCopy(copy.results.previousBest, { score: format(previousBest) });
    const timer = window.setTimeout(() => setComparison({ text, best: previousBest !== null && record.score > previousBest }), 0);
    return () => window.clearTimeout(timer);
  }, [copy, format, record]);
  return comparison;
}

export function PracticePanel({ locale, copy, compact = false }: { locale: SupportedLocale; copy: ArenaCopy; compact?: boolean }) {
  const history = usePracticeHistory();
  const streak = useLocalDailyStreak(locale);
  const number = useMemo(() => new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US"), [locale]);
  const local = (history ?? []).filter((record) => record.locale === locale);
  const best = (mode: PracticeRecord["mode"]) => {
    const value = bestPracticeScore(local, mode, locale);
    return value === null ? copy.practice.none : number.format(value);
  };
  return (
    <section className="practice-panel" aria-labelledby="practice-heading">
      <div className="practice-head">
        <h2 id="practice-heading">{copy.practice.heading}</h2>
        <p>{copy.practice.note}</p>
      </div>
      {/* The body keeps a reserved height so content below does not shift once storage is read. */}
      <div className="practice-body" aria-busy={history === null}>
      {history === null ? null : local.length === 0 && !streak ? (
        <p className="empty-state">{copy.practice.empty}</p>
      ) : (
        <dl className="practice-stats">
          <div><dt>{copy.practice.gamesPlayed}</dt><dd>{number.format(local.length)}</dd></div>
          <div data-mode="classic"><dt>{copy.practice.bestClassic}</dt><dd>{best("classic")}</dd></div>
          <div data-mode="rush"><dt>{copy.practice.bestRush}</dt><dd>{best("rush")}</dd></div>
          <div data-mode="daily"><dt>{copy.practice.dailyStreak}</dt><dd>{streak === null ? copy.practice.none : number.format(streak)}</dd></div>
        </dl>
      )}
      </div>
      {compact && <Link className="text-link" href={`/${locale}/progress`}>{copy.practice.viewProgress}</Link>}
    </section>
  );
}
