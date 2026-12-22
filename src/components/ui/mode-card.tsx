"use client";

import { useEffect, useState, type ReactNode } from "react";
import { BrowserDailyProgressRepository } from "@/adapters/browser-daily-progress-repository";
import { utcDateKey } from "@/domain/daily-selection";
import type { SupportedLocale } from "@/domain/types";
import { formatCopy, type ArenaCopy } from "@/i18n/arena";
import { Icon } from "./icons";
import { MODE_ICON, type ArenaMode } from "./game";

export function ModeCard({ mode, index, name, pace, facts, summary, action, status, headingLevel = 3 }: {
  mode: ArenaMode;
  index: number;
  name: string;
  pace: string;
  facts: string;
  summary: string;
  action: ReactNode;
  status?: ReactNode;
  /** 3 under a section h2 (hub); 2 directly under the page h1 (mode select). */
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <article className="mode-card" data-mode={mode} aria-labelledby={`mode-${mode}-title`}>
      <div className="mode-card-top">
        <span className="mode-glyph"><Icon name={MODE_ICON[mode]} size={22} /></span>
        <span className="mode-index">{String(index).padStart(2, "0")}</span>
      </div>
      <p className="mode-pace">{pace}</p>
      <Heading id={`mode-${mode}-title`}>{name}</Heading>
      <p className="mode-facts">{facts}</p>
      <p className="mode-summary">{summary}</p>
      {status}
      <div className="mode-card-action">{action}</div>
    </article>
  );
}

export function nextUtcMidnight(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
}

type DailyStatusKind = "checking" | "available" | "progress" | "done" | "unknown";

/** Shows the real Daily state for this browser or account and the next UTC reset in local time. */
export function DailyStatus({ locale, copy }: { locale: SupportedLocale; copy: ArenaCopy }) {
  const [kind, setKind] = useState<DailyStatusKind>("checking");
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    let live = true;
    const tick = () => setNow(new Date());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 30_000);
    void (async () => {
      try {
        const doneLocally = await new BrowserDailyProgressRepository().hasOfficialCompletion(locale, utcDateKey(new Date()));
        const response = await fetch(`/api/daily?locale=${locale}`, { cache: "no-store" });
        if (!response.ok) throw new Error("unavailable");
        const payload = await response.json() as { officialComplete?: boolean; persistence?: string; state?: { phase?: string; mode?: string } | null };
        const official = payload.state?.mode === "official";
        const next: DailyStatusKind = payload.officialComplete || doneLocally || (official && payload.state?.phase === "completed")
          ? "done"
          : payload.state && payload.state.phase !== "completed" ? "progress" : "available";
        if (live) setKind(next);
      } catch {
        if (live) setKind("unknown");
      }
    })();
    return () => { live = false; window.clearTimeout(first); window.clearInterval(timer); };
  }, [locale]);

  const text = {
    checking: copy.hub.dailyChecking,
    available: copy.hub.dailyAvailable,
    progress: copy.hub.dailyInProgress,
    done: copy.hub.dailyDone,
    unknown: copy.hub.dailyUnknown,
  }[kind];
  let reset: { remaining: string; local: string } | null = null;
  if (now) {
    const midnight = nextUtcMidnight(now);
    const minutes = Math.max(0, Math.ceil((midnight.getTime() - now.getTime()) / 60_000));
    reset = {
      remaining: formatCopy(copy.hub.durationHM, { h: Math.floor(minutes / 60), m: minutes % 60 }),
      local: new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", { hour: "2-digit", minute: "2-digit" }).format(midnight),
    };
  }
  return (
    <div className="daily-status" data-state={kind}>
      <p className="daily-status-line">
        <Icon name={kind === "done" ? "check" : kind === "progress" ? "refresh" : kind === "unknown" ? "warning" : "sun"} size={16} />
        <span>{text}</span>
      </p>
      {reset && (
        <p className="daily-reset">
          <span>{formatCopy(copy.hub.resetsIn, { time: reset.remaining })}</span>
          <span>{formatCopy(copy.hub.resetsAt, { local: reset.local })}</span>
        </p>
      )}
    </div>
  );
}
